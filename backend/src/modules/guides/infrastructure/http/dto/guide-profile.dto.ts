import { ApiProperty } from '@nestjs/swagger';
import { VerificationDocumentDto } from '../../../../../common/dto/verification-document.dto.js';
import { VerificationStatus } from '../../../../../common/enums/verification-status.enum.js';
import { toUserDto } from '../../../../../common/infrastructure/user-dto.mapper.js';
import { UserDto } from '../../../../users/infrastructure/http/dto/user.dto.js';
import {
  missingGuideDocuments,
  type GuideProfileDetail,
} from '../../../domain/guide-profile.js';
import {
  GUIDE_CREDENTIAL_TYPES,
  GuideDocumentType,
} from '../../../domain/guides.enums.js';
import type { GuideCredentialType } from '../../../domain/guides.enums.js';
import { GuideRouteDto } from './guide-route.dto.js';

export class GuideProfileDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: UserDto })
  user: UserDto;

  @ApiProperty({ example: '6123456-1B' })
  nationalId: string;

  @ApiProperty({ enum: GUIDE_CREDENTIAL_TYPES, nullable: true })
  credentialType: GuideCredentialType | null;

  @ApiProperty({ nullable: true })
  bioEs: string | null;

  @ApiProperty({ nullable: true })
  bioEn: string | null;

  @ApiProperty({ example: ['es', 'en'] })
  languages: string[];

  @ApiProperty()
  yearsExperience: number;

  @ApiProperty({ enum: VerificationStatus })
  verificationStatus: VerificationStatus;

  @ApiProperty({ nullable: true })
  rejectionReason: string | null;

  @ApiProperty({ nullable: true })
  verifiedAt: Date | null;

  @ApiProperty({
    nullable: true,
    description:
      'Primera aprobación. Conserva el acceso limitado durante una renovación',
  })
  firstApprovedAt: Date | null;

  @ApiProperty()
  ratingAverage: number;

  @ApiProperty()
  reviewsCount: number;

  @ApiProperty({ type: [VerificationDocumentDto] })
  documents: VerificationDocumentDto[];

  @ApiProperty({
    enum: GuideDocumentType,
    isArray: true,
    description: 'Documentos que faltan o están vencidos',
  })
  missingDocuments: GuideDocumentType[];

  @ApiProperty({ type: [GuideRouteDto] })
  routes: GuideRouteDto[];

  static fromDomain(profile: GuideProfileDetail): GuideProfileDto {
    const documents = profile.documents;
    return {
      id: profile.id,
      user: toUserDto(profile.user),
      nationalId: profile.nationalId,
      credentialType: profile.credentialType,
      bioEs: profile.bioEs,
      bioEn: profile.bioEn,
      languages: profile.languages,
      yearsExperience: profile.yearsExperience,
      verificationStatus: profile.verificationStatus,
      rejectionReason: profile.rejectionReason,
      verifiedAt: profile.verifiedAt,
      firstApprovedAt: profile.firstApprovedAt,
      ratingAverage: profile.ratingAverage,
      reviewsCount: profile.reviewsCount,
      documents: documents.map((document) =>
        VerificationDocumentDto.fromEntity(document),
      ),
      missingDocuments: missingGuideDocuments(documents),
      routes: profile.routes.map((guideRoute) =>
        GuideRouteDto.fromDomain(guideRoute),
      ),
    };
  }
}
