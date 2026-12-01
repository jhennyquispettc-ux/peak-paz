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
});
