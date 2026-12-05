import { DataSource } from 'typeorm';
import { ScryptPasswordHasher } from '../../modules/auth/infrastructure/security/scrypt-password-hasher.js';
import { User } from '../../modules/users/infrastructure/persistence/user.entity.js';
import {
  UserRole,
  UserStatus,
} from '../../modules/users/domain/users.enums.js';

export interface AdminSeedData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export async function seedAdmin(
  dataSource: DataSource,
  admin: AdminSeedData,
): Promise<'created' | 'already-exists'> {
  const repository = dataSource.getRepository(User);
  const email = admin.email.trim().toLowerCase();

  const exists = await repository
    .createQueryBuilder('user')
    .withDeleted()
    .where('LOWER(user.email) = :email', { email })
    .getExists();
  if (exists) return 'already-exists';

  await repository.save(
    repository.create({
      email,
      passwordHash: await new ScryptPasswordHasher().hash(admin.password),
      firstName: admin.firstName,
      lastName: admin.lastName,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    }),
  );
  return 'created';
}
