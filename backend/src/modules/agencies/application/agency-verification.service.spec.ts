import { Readable } from 'node:stream';
import type { FileStorage } from '../../../common/application/ports/file-storage.port.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import type { InterviewService } from '../../verification/application/interview.service.js';
import {
  DocumentNotFoundError,
  DocumentsIncompleteError,
} from '../../verification/domain/verification.errors.js';
import {
  AgencyDocumentType,
  REQUIRED_AGENCY_DOCUMENTS,
} from '../domain/agencies.enums.js';
import { AgencyNotFoundError } from '../domain/agencies.errors.js';
import type { AgencyDetail } from '../domain/agency.js';
import type { AgencyDocumentRepository } from './ports/agency-document.repository.js';
import type { AgencyRepository } from './ports/agency.repository.js';
import { AgencyVerificationService } from './agency-verification.service.js';

const now = new Date('2026-06-01T12:00:00Z');

function completeAgency(overrides: Partial<AgencyDetail> = {}): AgencyDetail {
  return {
    id: 'agency-1',
    verificationStatus: VerificationStatus.PENDING,
    rejectionReason: 'anterior',
    documents: REQUIRED_AGENCY_DOCUMENTS.map((type) => ({
      id: type,
      agencyId: 'agency-1',
      type,
      url: 'u',
      publicId: 'p',
      expiresAt: null,
      uploadedAt: now,
    })),
    ...overrides,
  } as unknown as AgencyDetail;
}

function build(found: AgencyDetail | null = completeAgency()) {
  const agencies = {
    findById: vi.fn(async () => found),
    findPage: vi.fn(async () => ({ items: [], total: 0 })),
    save: vi.fn(async (value) => value),
  };
  const documents = {
    findOwned: vi.fn(async () => ({ id: 'd', publicId: 'p', url: 'u' })),
  };
  const storage = {
    open: vi.fn(async () => ({
      stream: Readable.from([]),
      mimetype: 'application/pdf',
    })),
  };
  const interviews = {
    assertCanApprove: vi.fn(async () => undefined),
  };
  const service = new AgencyVerificationService(
    { now: () => now },
    agencies as unknown as AgencyRepository,
    documents as unknown as AgencyDocumentRepository,
    storage as unknown as FileStorage,
    interviews as unknown as InterviewService,
  );
  return { service, agencies, documents, storage, interviews };
}

describe('AgencyVerificationService', () => {
  it('delega el listado y la consulta por identificador', async () => {
    const { service, agencies } = build();
    await service.list({ skip: 0, take: 10 });
    expect(agencies.findPage).toHaveBeenCalledWith({ skip: 0, take: 10 });
    expect((await service.getById('agency-1')).id).toBe('agency-1');
  });

  it('falla si la agencia no existe', async () => {
    const { service } = build(null);
    await expect(service.getById('x')).rejects.toBeInstanceOf(
      AgencyNotFoundError,
    );
  });

  it('aprueba con documentos completos y entrevista válida limpiando el motivo', async () => {
    const { service, agencies, interviews } = build();
    await service.decide(
      'agency-1',
      { status: VerificationStatus.APPROVED },
      'admin-1',
    );
    expect(interviews.assertCanApprove).toHaveBeenCalledWith(
      'AGENCY',
      'agency-1',
    );
    expect(agencies.save).toHaveBeenCalledWith(
      expect.objectContaining({
        verificationStatus: VerificationStatus.APPROVED,
        rejectionReason: null,
        verifiedById: 'admin-1',
        verifiedAt: now,
      }),
    );
  });

  it('no aprueba si faltan documentos requeridos', async () => {
    const { service, agencies } = build(completeAgency({ documents: [] }));
    await expect(
      service.decide(
        'agency-1',
        { status: VerificationStatus.APPROVED },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(DocumentsIncompleteError);
    expect(agencies.save).not.toHaveBeenCalled();
  });

  it('rechaza guardando el motivo o nulo si no se indica', async () => {
    const { service, agencies } = build();
    await service.decide(
      'agency-1',
      { status: VerificationStatus.REJECTED, rejectionReason: 'Incompleto' },
      'admin-1',
    );
    await service.decide(
      'agency-1',
      { status: VerificationStatus.REJECTED },
      'admin-1',
    );
    const calls = (agencies.save as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls[0][0].rejectionReason).toBe('Incompleto');
    expect(calls[1][0].rejectionReason).toBeNull();
  });

  it('abre documentos de la agencia y falla con uno inexistente', async () => {
    const { service, documents } = build();
    const opened = await service.openDocument('agency-1', 'd');
    expect(opened.mimetype).toBe('application/pdf');
    documents.findOwned.mockResolvedValueOnce(null as never);
    await expect(
      service.openDocument('agency-1', AgencyDocumentType.TAX_ID),
    ).rejects.toBeInstanceOf(DocumentNotFoundError);
  });
});
