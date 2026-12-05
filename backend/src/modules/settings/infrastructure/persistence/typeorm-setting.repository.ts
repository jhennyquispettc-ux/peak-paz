import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { SettingRepository } from '../../application/ports/setting.repository.js';
import type { Setting } from '../../domain/setting.js';
import { Setting as SettingOrm } from './setting.entity.js';

function toDomainSetting(orm: SettingOrm): Setting {
  return {
    key: orm.key,
    value: orm.value,
    description: orm.description,
    updatedAt: orm.updatedAt,
  };
}

@Injectable()
export class TypeOrmSettingRepository implements SettingRepository {
  constructor(
    @InjectRepository(SettingOrm)
    private readonly repository: Repository<SettingOrm>,
  ) {}

  async findAll(): Promise<Setting[]> {
    const settings = await this.repository.find({ order: { key: 'ASC' } });
    return settings.map(toDomainSetting);
  }

  async findByKey(key: string): Promise<Setting | null> {
    const found = await this.repository.findOne({ where: { key } });
    return found ? toDomainSetting(found) : null;
  }

  async save(setting: Setting): Promise<Setting> {
    const saved = await this.repository.save(
      Object.assign(new SettingOrm(), setting),
    );
    return toDomainSetting(saved);
  }
}
