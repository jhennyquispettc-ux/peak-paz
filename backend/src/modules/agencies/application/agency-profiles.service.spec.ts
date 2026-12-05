import { Readable } from 'node:stream';
import type { FileStorage } from '../../../common/application/ports/file-storage.port.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import type { DocumentReviewService } from '../../verification/application/document-review.service.js';
import {
  DocumentFileRequiredError,
  DocumentNotFoundError,
  DocumentsIncompleteError,
  ProfileLockedError,
  ReviewNotAvailableError,
} from '../../verification/domain/verification.errors.js';
import {
  AgencyDocumentType,
  REQUIRED_AGENCY_DOCUMENTS,
} from '../domain/agencies.enums.js';
import { AgencyNotFoundError } from '../domain/agencies.errors.js';
import type { AgencyDetail, AgencyDocument } from '../domain/agency.js';
import type { AgencyDocumentRepository } from './ports/agency-document.repository.js';
import type { AgencyRepository } from './ports/agency.repository.js';
import { AgencyProfilesService } from './agency-profiles.service.js';

const pdf = Buffer.from('%PDF-1.4 contenido de prueba');

function document(
  type: AgencyDocumentType,
  expiresAt: string | null = null,
): AgencyDocument {
  return {
    id: `doc-${type}`,
    agencyId: 'agency-1',
    type,
    url: `https://files.test/${type}`,
    publicId: `public-${type}`,
    expiresAt,
    uploadedAt: new Date('2026-01-01T00:00:00Z'),
  };
}

function agency(overrides: Partial<AgencyDetail> = {}): AgencyDetail {
  return {
    id: 'agency-1',
    userId: 'user-1',
    legalName: 'Andes Tours',
    taxId: '123',
    operatorLicense: null,
    association: null,
    address: 'Calle 1',
    descriptionEs: null,
    descriptionEn: null,
    verificationStatus: VerificationStatus.PENDING,
    rejectionReason: null,
    verifiedById: null,
    verifiedAt: null,
    ratingAverage: 0,
    hiddenUntil: null,
    reviewsCount: 0,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    user: {} as AgencyDetail['user'],
    documents: [],
    ...overrides,
  };
}

function allDocuments(): AgencyDocument[] {
  return REQUIRED_AGENCY_DOCUMENTS.map((type) => document(type));
}

function build(current: AgencyDetail | null = agency()) {
  const agencies = {
    findByUserId: vi.fn(async () => current),
    findPlainByUserId: vi.fn(async () => current),
    existsByTaxId: vi.fn(async () => true),
    insert: vi.fn(async (data) => ({ id: 'agency-new', ...data })),
    save: vi.fn(async (value) => value),
  };
  const documents = {
    insert: vi.fn(async (data) => ({
      id: 'doc-new',
      uploadedAt: new Date(),
      ...data,
    })),
    delete: vi.fn(async () => undefined),
    findOwned: vi.fn(
      async (id: string) =>
        current?.documents.find((item) => item.id === id) ?? null,
    ),
  };
  const storage = {
    save: vi.fn(async () => ({ url: 'https://files.test/new', publicId: 'p' })),
    open: vi.fn(async () => ({
      stream: Readable.from([]),
      mimetype: 'application/pdf',
    })),
    remove: vi.fn(async () => undefined),
  };
  const documentReviews = {
    requestAfterUpload: vi.fn(async () => undefined),
  };
  const service = new AgencyProfilesService(
    agencies as unknown as AgencyRepository,
    documents as unknown as AgencyDocumentRepository,
    storage as unknown as FileStorage,
    documentReviews as unknown as DocumentReviewService,
  );
  return { service, agencies, documents, storage, documentReviews };
}

describe('AgencyProfilesService', () => {
  it('crea la agencia en estado pendiente con descripciones nulas por defecto', async () => {
    const { service, agencies } = build();
    await service.createForUser({} as never, 'user-1', {
      legalName: 'Andes Tours',
      taxId: '123',
      address: 'Calle 1',
    });
    expect(agencies.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        descriptionEs: null,
        descriptionEn: null,
        verificationStatus: VerificationStatus.PENDING,
      }),
      expect.anything(),
    );
  });

  it('consulta la existencia de un NIT', async () => {
    const { service } = build();
    expect(await service.existsByTaxId('123')).toBe(true);
  });

  it('falla si el usuario no tiene agencia', async () => {
    const { service } = build(null);
    await expect(service.getMine('user-1')).rejects.toBeInstanceOf(
      AgencyNotFoundError,
    );
    await expect(
      service.updateMine('user-1', { address: 'x' }),
    ).rejects.toBeInstanceOf(AgencyNotFoundError);
  });

  it('bloquea el cambio de datos legales cuando la agencia está aprobada', async () => {
    const { service, agencies } = build(
      agency({ verificationStatus: VerificationStatus.APPROVED }),
    );
    await expect(
      service.updateMine('user-1', { legalName: 'Otro nombre' }),
    ).rejects.toBeInstanceOf(ProfileLockedError);
    expect(agencies.save).not.toHaveBeenCalled();
  });

  it('permite cambiar datos no legales de una agencia aprobada e ignora campos indefinidos', async () => {
    const { service, agencies } = build(
      agency({ verificationStatus: VerificationStatus.APPROVED }),
    );
    await service.updateMine('user-1', {
      address: 'Calle 2',
      legalName: undefined,
    });
    expect(agencies.save).toHaveBeenCalledWith(
      expect.objectContaining({ address: 'Calle 2', legalName: 'Andes Tours' }),
    );
  });

  it('rechaza un archivo ausente al subir un documento', async () => {
    const { service } = build();
    await expect(
      service.uploadDocument(
        'user-1',
        { type: AgencyDocumentType.TAX_ID },
        undefined,
      ),
    ).rejects.toBeInstanceOf(DocumentFileRequiredError);
  });

  it('reemplaza el documento anterior del mismo tipo y no pide revisión si faltan documentos', async () => {
    const previous = document(AgencyDocumentType.TAX_ID);
    const { service, documents, storage, documentReviews } = build(
      agency({ documents: [previous] }),
    );
    await service.uploadDocument(
      'user-1',
      { type: AgencyDocumentType.TAX_ID },
      { buffer: pdf } as never,
    );
    expect(documents.delete).toHaveBeenCalledWith(previous.id);
    expect(storage.remove).toHaveBeenCalledWith(previous);
    expect(documentReviews.requestAfterUpload).not.toHaveBeenCalled();
  });

  it('pide revisión cuando el expediente queda completo', async () => {
    const { service, documentReviews } = build(
      agency({ documents: allDocuments() }),
    );
    await service.uploadDocument(
      'user-1',
      { type: AgencyDocumentType.TAX_ID },
      { buffer: pdf } as never,
    );
    expect(documentReviews.requestAfterUpload).toHaveBeenCalledWith(
      'AGENCY',
      'agency-1',
    );
  });

  it('elimina el archivo subido si falla el registro del documento', async () => {
    const { service, documents, storage } = build();
    documents.insert.mockRejectedValueOnce(new Error('fallo de base de datos'));
    await expect(
      service.uploadDocument('user-1', { type: AgencyDocumentType.TAX_ID }, {
        buffer: pdf,
      } as never),
    ).rejects.toThrow('fallo de base de datos');
    expect(storage.remove).toHaveBeenCalledWith(
      expect.objectContaining({ publicId: 'p' }),
    );
  });

  it('elimina y abre solo documentos propios', async () => {
    const own = document(AgencyDocumentType.TAX_ID);
    const { service, documents, storage } = build(agency({ documents: [own] }));
    await service.removeDocument('user-1', own.id);
    expect(documents.delete).toHaveBeenCalledWith(own.id);
    expect(storage.remove).toHaveBeenCalledWith(own);
    const opened = await service.openDocument('user-1', own.id);
    expect(opened.mimetype).toBe('application/pdf');
    await expect(
      service.openDocument('user-1', 'ajeno'),
    ).rejects.toBeInstanceOf(DocumentNotFoundError);
  });

  it('falla al abrir un documento si no hay agencia', async () => {
    const { service } = build(null);
    await expect(service.openDocument('user-1', 'x')).rejects.toBeInstanceOf(
      AgencyNotFoundError,
    );
  });

  it('solo permite pedir revisión a una agencia rechazada', async () => {
    const { service } = build(agency());
    await expect(service.requestReview('user-1')).rejects.toBeInstanceOf(
      ReviewNotAvailableError,
    );
  });

  it('exige documentos completos para pedir una nueva revisión', async () => {
    const { service } = build(
      agency({ verificationStatus: VerificationStatus.REJECTED }),
    );
    await expect(service.requestReview('user-1')).rejects.toBeInstanceOf(
      DocumentsIncompleteError,
    );
  });

  it('devuelve la agencia rechazada a pendiente al pedir revisión', async () => {
    const { service, agencies } = build(
      agency({
        verificationStatus: VerificationStatus.REJECTED,
        rejectionReason: 'Falta información',
        documents: allDocuments(),
      }),
    );
    await service.requestReview('user-1');
    expect(agencies.save).toHaveBeenCalledWith(
      expect.objectContaining({
        verificationStatus: VerificationStatus.PENDING,
        rejectionReason: null,
      }),
    );
  });
});
