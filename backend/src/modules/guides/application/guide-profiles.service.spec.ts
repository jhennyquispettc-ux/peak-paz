import { Readable } from 'node:stream';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import { RouteNotFoundError } from '../../routes/domain/routes.errors.js';
import {
  DocumentNotFoundError,
  DocumentsIncompleteError,
  EmailNotVerifiedForReviewError,
  ProfileLockedError,
  ProviderNotApprovedError,
  ReviewNotAvailableError,
} from '../../verification/domain/verification.errors.js';
import {
  GuideNotFoundError,
  GuideRouteAlreadyRequestedError,
  GuideRouteNotFoundError,
} from '../domain/guides.errors.js';
import {
  GuideDocumentType,
  REQUIRED_GUIDE_DOCUMENTS,
} from '../domain/guides.enums.js';
import { GuideProfilesService } from './guide-profiles.service.js';

const pdf = Buffer.from('%PDF-1.4 contenido de prueba');
const tx = {} as never;

function document(type: GuideDocumentType) {
  return {
    id: `doc-${type}`,
    guideProfileId: 'guide-1',
    type,
    url: `https://files.test/${type}`,
    publicId: `public-${type}`,
    expiresAt: null,
  };
}

function profile(overrides: Record<string, unknown> = {}) {
  return {
    id: 'guide-1',
    userId: 'user-1',
    nationalId: '111',
    verificationStatus: VerificationStatus.PENDING,
    firstApprovedAt: null,
    user: { emailVerifiedAt: new Date('2026-01-01T00:00:00Z') },
    documents: [] as ReturnType<typeof document>[],
    ...overrides,
  };
}

function completeDocuments() {
  return REQUIRED_GUIDE_DOCUMENTS.map((type) => document(type));
}

function build(current: ReturnType<typeof profile> | null = profile()) {
  const guides = {
    insert: vi.fn(async (data) => ({ id: 'guide-new', ...data })),
    lockByUserId: vi.fn(async () => current),
    lockById: vi.fn(async () => current),
    lockWithDocumentsByUserId: vi.fn(async () => current),
    findWithDocumentsByUserId: vi.fn(async () => current),
    findByUserId: vi.fn(async () => current),
    findPlainByUserId: vi.fn(async () => current),
    save: vi.fn(async (value) => value),
    resetApprovalIfApproved: vi.fn(async () => undefined),
    setCredentialType: vi.fn(async () => undefined),
  };
  const documents = {
    findByType: vi.fn(async () => [] as ReturnType<typeof document>[]),
    deleteByType: vi.fn(async () => undefined),
    deleteById: vi.fn(async () => undefined),
    insert: vi.fn(async (data) => ({ id: 'doc-new', ...data })),
    findOwned: vi.fn(
      async (id: string) =>
        current?.documents.find((item) => item.id === id) ?? null,
    ),
  };
  const guideRoutes = {
    find: vi.fn(async () => null as Record<string, unknown> | null),
    save: vi.fn(async (value) => ({ id: 'gr-1', ...value })),
    delete: vi.fn(async () => true),
  };
  const routes = {
    findById: vi.fn(async () => ({ id: 'route-1', isPublished: true })),
  };
  const storage = {
    save: vi.fn(async () => ({ url: 'https://files.test/new', publicId: 'p' })),
    open: vi.fn(async () => ({
      stream: Readable.from([]),
      mimetype: 'application/pdf',
    })),
    remove: vi.fn(async () => undefined),
  };
  const accountVerification = { submitGuide: vi.fn(async () => undefined) };
  const documentReviews = { requestAfterUpload: vi.fn(async () => undefined) };
  const service = new GuideProfilesService(
    { run: async (work) => work(tx) },
    guides as never,
    documents as never,
    guideRoutes as never,
    routes as never,
    storage as never,
    accountVerification as never,
    documentReviews as never,
  );
  return {
    service,
    guides,
    documents,
    guideRoutes,
    routes,
    storage,
    accountVerification,
    documentReviews,
  };
}

describe('GuideProfilesService', () => {
  it('crea el perfil pendiente con biografías nulas por defecto', async () => {
    const { service, guides } = build();
    await service.createForUser(tx, 'user-1', {
      nationalId: '111',
      languages: ['es'],
      yearsExperience: 3,
    });
    expect(guides.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        bioEs: null,
        bioEn: null,
        verificationStatus: VerificationStatus.PENDING,
      }),
      tx,
    );
  });

  it('indica si el guía está aprobado al bloquear su perfil', async () => {
    const approved = build(
      profile({ verificationStatus: VerificationStatus.APPROVED }),
    );
    expect(await approved.service.lockAndCheckApproved('user-1', tx)).toBe(
      true,
    );
    const pending = build();
    expect(await pending.service.lockAndCheckApproved('user-1', tx)).toBe(
      false,
    );
    const missing = build(null);
    expect(await missing.service.lockAndCheckApproved('user-1', tx)).toBe(
      false,
    );
  });

  it('resume el acceso del guía según su estado y documentos', async () => {
    expect(await build(null).service.accessSummary('user-1')).toBeNull();
    const summary = await build(
      profile({
        verificationStatus: VerificationStatus.APPROVED,
        firstApprovedAt: new Date(),
        documents: completeDocuments(),
      }),
    ).service.accessSummary('user-1');
    expect(summary).toEqual({
      approved: true,
      everApproved: true,
      documentsCurrent: true,
    });
    const incomplete = await build().service.accessSummary('user-1');
    expect(incomplete).toEqual({
      approved: false,
      everApproved: false,
      documentsCurrent: false,
    });
  });

  it('falla al consultar o actualizar un perfil inexistente', async () => {
    const { service } = build(null);
    await expect(service.getMine('user-1')).rejects.toBeInstanceOf(
      GuideNotFoundError,
    );
    await expect(
      service.updateMine('user-1', { bioEs: 'x' }),
    ).rejects.toBeInstanceOf(GuideNotFoundError);
  });

  it('bloquea el cambio de identidad de un guía aprobado', async () => {
    const { service, guides } = build(
      profile({ verificationStatus: VerificationStatus.APPROVED }),
    );
    await expect(
      service.updateMine('user-1', { nationalId: '999' }),
    ).rejects.toBeInstanceOf(ProfileLockedError);
    expect(guides.save).not.toHaveBeenCalled();
  });

  it('actualiza solo los campos definidos', async () => {
    const { service, guides } = build();
    await service.updateMine('user-1', { nationalId: '999', bioEs: undefined });
    expect(guides.save).toHaveBeenCalledWith(
      expect.objectContaining({ nationalId: '999' }),
      tx,
    );
  });

  it('registra el tipo de credencial y reemplaza el documento anterior', async () => {
    const previous = document(GuideDocumentType.GUIDE_CREDENTIAL);
    const { service, guides, documents, storage, documentReviews } = build(
      profile({ documents: [previous] }),
    );
    documents.findByType.mockResolvedValueOnce([previous]);
    await service.uploadDocument(
      'user-1',
      {
        type: GuideDocumentType.GUIDE_CREDENTIAL,
        credentialType: 'TOURISM_GUIDE' as never,
      },
      { buffer: pdf } as never,
    );
    expect(guides.setCredentialType).toHaveBeenCalled();
    expect(storage.remove).toHaveBeenCalledWith(previous);
    expect(documentReviews.requestAfterUpload).not.toHaveBeenCalled();
  });

  it('no registra credencial para otros tipos de documento y pide revisión al completar el expediente', async () => {
    const { service, guides, documentReviews } = build(
      profile({ documents: completeDocuments() }),
    );
    await service.uploadDocument(
      'user-1',
      { type: GuideDocumentType.NATIONAL_ID },
      { buffer: pdf } as never,
    );
    expect(guides.setCredentialType).not.toHaveBeenCalled();
    expect(documentReviews.requestAfterUpload).toHaveBeenCalledWith(
      'GUIDE',
      'guide-1',
    );
  });

  it('elimina el archivo nuevo si falla el registro del documento', async () => {
    const { service, documents, storage } = build();
    documents.insert.mockRejectedValueOnce(new Error('fallo'));
    await expect(
      service.uploadDocument(
        'user-1',
        { type: GuideDocumentType.NATIONAL_ID },
        { buffer: pdf } as never,
      ),
    ).rejects.toThrow('fallo');
    expect(storage.remove).toHaveBeenCalledWith(
      expect.objectContaining({ publicId: 'p' }),
    );
  });

  it('elimina y abre solo documentos propios', async () => {
    const own = document(GuideDocumentType.NATIONAL_ID);
    const { service, documents, guides, storage } = build(
      profile({ documents: [own] }),
    );
    await service.removeDocument('user-1', own.id);
    expect(documents.deleteById).toHaveBeenCalledWith(own.id, tx);
    expect(guides.resetApprovalIfApproved).toHaveBeenCalled();
    expect(storage.remove).toHaveBeenCalledWith(own);
    expect((await service.openDocument('user-1', own.id)).mimetype).toBe(
      'application/pdf',
    );
    await expect(
      service.openDocument('user-1', 'ajeno'),
    ).rejects.toBeInstanceOf(DocumentNotFoundError);
  });

  it('valida las condiciones para pedir revisión', async () => {
    await expect(build(null).service.requestReview('u')).rejects.toBeInstanceOf(
      GuideNotFoundError,
    );
    await expect(
      build(
        profile({ verificationStatus: VerificationStatus.APPROVED }),
      ).service.requestReview('u'),
    ).rejects.toBeInstanceOf(ReviewNotAvailableError);
    await expect(
      build(profile({ user: { emailVerifiedAt: null } })).service.requestReview(
        'u',
      ),
    ).rejects.toBeInstanceOf(EmailNotVerifiedForReviewError);
    await expect(build().service.requestReview('u')).rejects.toBeInstanceOf(
      DocumentsIncompleteError,
    );
  });

  it('envía la verificación indicando si es un reenvío tras un rechazo', async () => {
    const { service, accountVerification, guides } = build(
      profile({
        verificationStatus: VerificationStatus.REJECTED,
        documents: completeDocuments(),
      }),
    );
    await service.requestReview('user-1');
    expect(accountVerification.submitGuide).toHaveBeenCalledWith(
      expect.anything(),
      true,
      tx,
    );
    expect(guides.save).toHaveBeenCalledWith(
      expect.objectContaining({
        verificationStatus: VerificationStatus.PENDING,
        rejectionReason: null,
      }),
      tx,
    );
  });

  describe('solicitud de rutas', () => {
    const approved = () =>
      profile({
        verificationStatus: VerificationStatus.APPROVED,
        documents: completeDocuments(),
      });

    it('exige un guía aprobado', async () => {
      await expect(
        build().service.requestRoute('user-1', 'route-1'),
      ).rejects.toBeInstanceOf(ProviderNotApprovedError);
    });

    it('exige una ruta publicada', async () => {
      const { service, routes } = build(approved());
      routes.findById.mockResolvedValueOnce({ id: 'r', isPublished: false });
      await expect(
        service.requestRoute('user-1', 'route-1'),
      ).rejects.toBeInstanceOf(RouteNotFoundError);
      routes.findById.mockResolvedValueOnce(null as never);
      await expect(
        service.requestRoute('user-1', 'route-1'),
      ).rejects.toBeInstanceOf(RouteNotFoundError);
    });

    it('rechaza una solicitud repetida salvo que la anterior fue rechazada', async () => {
      const { service, guideRoutes } = build(approved());
      guideRoutes.find.mockResolvedValueOnce({
        id: 'gr-0',
        status: VerificationStatus.PENDING,
      });
      await expect(
        service.requestRoute('user-1', 'route-1'),
      ).rejects.toBeInstanceOf(GuideRouteAlreadyRequestedError);
      guideRoutes.find.mockResolvedValueOnce({
        id: 'gr-0',
        status: VerificationStatus.REJECTED,
      });
      const renewed = await service.requestRoute('user-1', 'route-1');
      expect(renewed.id).toBe('gr-0');
    });

    it('crea una solicitud nueva pendiente', async () => {
      const { service, guideRoutes } = build(approved());
      const created = await service.requestRoute('user-1', 'route-1');
      expect(guideRoutes.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: VerificationStatus.PENDING }),
      );
      expect(created.route).toEqual({ id: 'route-1', isPublished: true });
    });

    it('retira una ruta solicitada y falla si no existía', async () => {
      const { service, guideRoutes } = build();
      await service.withdrawRoute('user-1', 'route-1');
      guideRoutes.delete.mockResolvedValueOnce(false);
      await expect(
        service.withdrawRoute('user-1', 'route-1'),
      ).rejects.toBeInstanceOf(GuideRouteNotFoundError);
      await expect(
        build(null).service.withdrawRoute('user-1', 'route-1'),
      ).rejects.toBeInstanceOf(GuideNotFoundError);
    });
  });
});
