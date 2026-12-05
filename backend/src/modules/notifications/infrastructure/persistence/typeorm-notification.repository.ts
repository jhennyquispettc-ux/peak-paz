import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import { omit } from '../../../../common/infrastructure/omit.js';
import { User } from '../../../users/entities/user.entity.js';
import { UserRole, UserStatus } from '../../../users/users.enums.js';
import type { NotificationRepository } from '../../application/ports/notification.repository.js';
import type {
  NewNotification,
  Notification,
  NotificationRecipient,
  PendingEmail,
} from '../../domain/notification.js';
import { NotificationStatus } from '../../domain/notifications.enums.js';
import { Notification as NotificationOrm } from './notification.entity.js';

function toDomainNotification(orm: NotificationOrm): Notification {
  return omit(orm, ['user']);
}

@Injectable()
export class TypeOrmNotificationRepository implements NotificationRepository {
  constructor(
    @InjectRepository(NotificationOrm)
    private readonly notifications: Repository<NotificationOrm>,
  ) {}

  async create(
    data: NewNotification,
    tx: TransactionContext,
  ): Promise<Notification> {
    const repository = (tx as EntityManager).getRepository(NotificationOrm);
    return toDomainNotification(await repository.save(repository.create(data)));
  }

  async findRecipient(
    userId: string,
    tx: TransactionContext,
  ): Promise<NotificationRecipient | null> {
    const user = await (tx as EntityManager)
      .getRepository(User)
      .findOne({ where: { id: userId } });
    return user ? { id: user.id, language: user.language } : null;
  }

  async findActiveAdminIds(tx: TransactionContext): Promise<string[]> {
    const admins = await (tx as EntityManager).getRepository(User).find({
      where: { role: UserRole.ADMIN, status: UserStatus.ACTIVE },
    });
    return admins.map((admin) => admin.id);
  }

  async findPendingEmail(id: string): Promise<PendingEmail | null> {
    const found = await this.notifications.findOne({
      where: { id },
      relations: { user: true },
    });
    if (!found) return null;
    return {
      ...toDomainNotification(found),
      recipient: { email: found.user.email, firstName: found.user.firstName },
    };
  }

  async markSent(id: string, sentAt: Date): Promise<void> {
    await this.notifications.update(
      { id },
      { status: NotificationStatus.SENT, sentAt, lastError: null },
    );
  }

  async markFailed(id: string, error: string): Promise<void> {
    await this.notifications.update(
      { id },
      { status: NotificationStatus.FAILED, lastError: error.slice(0, 1000) },
    );
  }

  async findPage(
    userId: string,
    skip: number,
    take: number,
    unreadOnly: boolean,
  ): Promise<Page<Notification>> {
    const [items, total] = await this.notifications.findAndCount({
      where: unreadOnly ? { userId, readAt: IsNull() } : { userId },
      order: { createdAt: 'DESC' },
      skip,
      take,
    });
    return { items: items.map(toDomainNotification), total };
  }

  countUnread(userId: string): Promise<number> {
    return this.notifications.count({ where: { userId, readAt: IsNull() } });
  }

  async markRead(userId: string, id: string, readAt: Date): Promise<boolean> {
    const result = await this.notifications.update(
      { id, userId, readAt: IsNull() },
      { readAt },
    );
    if ((result.affected ?? 0) > 0) return true;
    return this.notifications.exists({ where: { id, userId } });
  }

  async markAllRead(userId: string, readAt: Date): Promise<number> {
    const result = await this.notifications.update(
      { userId, readAt: IsNull() },
      { readAt },
    );
    return result.affected ?? 0;
  }
}
