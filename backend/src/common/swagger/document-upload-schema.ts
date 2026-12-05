export function documentUploadSchema(types: string[]) {
  return {
    type: 'object' as const,
    required: ['type', 'file'],
    properties: {
      type: { type: 'string' as const, enum: types },
      expiresAt: { type: 'string' as const, format: 'date' },
      file: {
        type: 'string' as const,
        format: 'binary',
        description: 'PDF, JPG o PNG de hasta 5 MB',
      },
    },
  };
}
