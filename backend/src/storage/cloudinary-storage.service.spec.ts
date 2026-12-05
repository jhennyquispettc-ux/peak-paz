import { NotFoundException } from '@nestjs/common';
import { text } from 'node:stream/consumers';
import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorageService } from './cloudinary-storage.service.js';

describe('CloudinaryStorageService', () => {
  const storage = new CloudinaryStorageService({
    cloudName: 'demo',
    apiKey: 'key',
    apiSecret: 'secret',
  });
  const pdf = {
    url: 'https://res.cloudinary.com/demo/raw/private/s--abc--/v1/peak-paz/guides/1/k3xq9',
    publicId: 'peak-paz/guides/1/k3xq9',
  };
  const photo = {
    url: 'https://res.cloudinary.com/demo/image/private/s--abc--/v1/peak-paz/guides/1/p7.jpg',
    publicId: 'peak-paz/guides/1/p7',
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockDownload() {
    return vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => Promise.resolve(new Response('content')));
  }

  it('opens a PDF stored without extension as a raw file', async () => {
    const fetched = mockDownload();

    const opened = await storage.open(pdf);

    const link = fetched.mock.calls[0][0] as string;
    expect(link).toContain('/demo/raw/download');
    expect(link).toContain(encodeURIComponent(pdf.publicId));
    expect(opened.mimetype).toBe('application/pdf');
    expect(await text(opened.stream)).toBe('content');
  });

  it('opens an image with its extension', async () => {
    const fetched = mockDownload();

    const opened = await storage.open(photo);

    const link = fetched.mock.calls[0][0] as string;
    expect(link).toContain('/demo/image/download');
    expect(link).toContain('format=jpg');
    expect(opened.mimetype).toBe('image/jpeg');
  });

  it('removes a PDF stored without extension as a raw file', async () => {
    const destroy = vi
      .spyOn(cloudinary.uploader, 'destroy')
      .mockResolvedValue({ result: 'ok' });

    await storage.remove(pdf);

    expect(destroy).toHaveBeenCalledWith(pdf.publicId, {
      type: 'private',
      resource_type: 'raw',
    });
  });
  it('rejects incomplete credentials', () => {
    expect(
      () =>
        new CloudinaryStorageService({
          cloudName: '',
          apiKey: 'key',
          apiSecret: 'secret',
        }),
    ).toThrow('STORAGE_DRIVER=cloudinary');
  });

  it('removes an image as an image resource', async () => {
    const destroy = vi
      .spyOn(cloudinary.uploader, 'destroy')
      .mockResolvedValue({ result: 'ok' });

    await storage.remove(photo);

    expect(destroy).toHaveBeenCalledWith(photo.publicId, {
      type: 'private',
      resource_type: 'image',
    });
  });

  it('fails with a not found error when the download is rejected', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(new Response('missing', { status: 404 })),
    );

    await expect(storage.open(photo)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('fails with a not found error when the download has no body', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(new Response(null, { status: 200 })),
    );

    await expect(storage.open(pdf)).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('save', () => {
    function mockUpload(
      outcome: (
        callback: (error?: unknown, response?: unknown) => void,
      ) => void,
    ) {
      const end = vi.fn();
      const upload = vi
        .spyOn(cloudinary.uploader, 'upload_stream')
        .mockImplementation(((_options: unknown, callback: never) => {
          outcome(callback);
          return { end };
        }) as never);
      return { upload, end };
    }

    it('uploads a PDF as a private raw resource and returns its reference', async () => {
      const { upload, end } = mockUpload((callback) =>
        callback(undefined, { secure_url: 'https://x/raw/a', public_id: 'a' }),
      );
      const buffer = Buffer.from('pdf');

      const stored = await storage.save('guides/1', {
        buffer,
        extension: 'pdf',
        mimetype: 'application/pdf',
      });

      expect(stored).toEqual({ url: 'https://x/raw/a', publicId: 'a' });
      expect(upload).toHaveBeenCalledWith(
        expect.objectContaining({
          folder: 'peak-paz/guides/1',
          type: 'private',
          resource_type: 'raw',
        }),
        expect.any(Function),
      );
      expect(end).toHaveBeenCalledWith(buffer);
    });

    it('uploads images with the image resource type', async () => {
      const { upload } = mockUpload((callback) =>
        callback(undefined, { secure_url: 'u', public_id: 'p' }),
      );

      await storage.save('guides/1', {
        buffer: Buffer.from('x'),
        extension: 'jpg',
        mimetype: 'image/jpeg',
      });

      expect(upload).toHaveBeenCalledWith(
        expect.objectContaining({ resource_type: 'image' }),
        expect.any(Function),
      );
    });

    it('propagates the provider error', async () => {
      mockUpload((callback) => callback(new Error('quota exceeded')));

      await expect(
        storage.save('guides/1', {
          buffer: Buffer.from('x'),
          extension: 'jpg',
          mimetype: 'image/jpeg',
        }),
      ).rejects.toThrow('quota exceeded');
    });

    it('fails when the provider returns neither error nor response', async () => {
      mockUpload((callback) => callback(undefined, undefined));

      await expect(
        storage.save('guides/1', {
          buffer: Buffer.from('x'),
          extension: 'jpg',
          mimetype: 'image/jpeg',
        }),
      ).rejects.toThrow('Empty upload');
    });
  });
});
