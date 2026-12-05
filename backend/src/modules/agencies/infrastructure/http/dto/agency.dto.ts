import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../../../../common/dto/pagination-meta.dto.js';
import { VerificationDocumentDto } from '../../../../../common/dto/verification-document.dto.js';
import { VerificationStatus } from '../../../../../common/enums/verification-status.enum.js';
import { toUserDto } from '../../../../../common/infrastructure/user-dto.mapper.js';
import { UserDto } from '../../../../users/infrastructure/http/dto/user.dto.js';
import { AgencyDocumentType } from '../../../domain/agencies.enums.js';
import {
  hasCurrentAgencyDocuments,
  missingAgencyDocuments,
  type AgencyDetail,
} from '../../../domain/agency.js';

export class AgencyDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: UserDto, description: 'Representante de la agencia' })
  user: UserDto;

  @ApiProperty()
  legalName: string;

  @ApiProperty()
  taxId: string;

  @ApiProperty()
  address: string;

  @ApiProperty({ nullable: true })
  descriptionEs: string | null;

  @ApiProperty({ nullable: true })
  descriptionEn: string | null;

  @ApiProperty({ enum: VerificationStatus })
  verificationStatus: VerificationStatus;

  @ApiProperty({ nullable: true })
  rejectionReason: string | null;

  @ApiProperty({ nullable: true })
  verifiedAt: Date | null;

  @ApiProperty()
  ratingAverage: number;

  @ApiProperty()
  reviewsCount: number;

  @ApiProperty({ type: [VerificationDocumentDto] })
  documents: VerificationDocumentDto[];

  @ApiProperty({
    enum: AgencyDocumentType,
    isArray: true,
    description: 'Documentos que faltan o están vencidos',
  })
  missingDocuments: AgencyDocumentType[];

  static fromDomain(agency: AgencyDetail): AgencyDto {
    const documents = agency.documents;
    return {
      id: agency.id,
      user: toUserDto(agency.user),
      legalName: agency.legalName,
      taxId: agency.taxId,
      address: agency.address,
      descriptionEs: agency.descriptionEs,
      descriptionEn: agency.descriptionEn,
      verificationStatus: agency.verificationStatus,
      rejectionReason: agency.rejectionReason,
      verifiedAt: agency.verifiedAt,
      ratingAverage: agency.ratingAverage,
      reviewsCount: agency.reviewsCount,
      documents: documents.map((document) =>
        VerificationDocumentDto.fromEntity(document),
      ),
      missingDocuments: missingAgencyDocuments(documents),
    };
  }
}

export class AgencySummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  legalName: string;

  @ApiProperty()
  taxId: string;

  @ApiProperty()
  email: string;

  @ApiProperty({ enum: VerificationStatus })
  verificationStatus: VerificationStatus;

  @ApiProperty({ description: 'Tiene todos los documentos vigentes' })
  documentsComplete: boolean;

  @ApiProperty()
  createdAt: Date;

  static fromDomain(agency: AgencyDetail): AgencySummaryDto {
    return {
      id: agency.id,
      legalName: agency.legalName,
      taxId: agency.taxId,
      email: agency.user.email,
      verificationStatus: agency.verificationStatus,
      documentsComplete: hasCurrentAgencyDocuments(agency.documents),
      createdAt: agency.createdAt,
    };
  }
}

export class AgencyPageDto {
  @ApiProperty({ type: [AgencySummaryDto] })
  data: AgencySummaryDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
