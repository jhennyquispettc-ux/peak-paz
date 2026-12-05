import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { numericTransformer } from '../../../../common/transformers/numeric.transformer.js';
import { Booking } from '../../../bookings/infrastructure/persistence/booking.entity.js';
import { User } from '../../../users/infrastructure/persistence/user.entity.js';
import {
  ComplaintReason,
  ComplaintStatus,
} from '../../domain/strikes.enums.js';

@Entity('complaints')
@Index('IDX_complaints_booking', ['bookingId'])
@Index('IDX_complaints_status', ['status', 'createdAt'])
@Unique('UQ_complaints_booking', ['bookingId'])
export class Complaint {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'booking_id', type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'booking_id' })
  booking: Relation<Booking>;

  @Column({ type: 'text' })
  description: string;

  @Column({
    type: 'enum',
    enum: ComplaintReason,
    enumName: 'complaint_reason',
    default: ComplaintReason.GENERAL,
  })
  reason: ComplaintReason;

  @Column({
    type: 'enum',
    enum: ComplaintStatus,
    enumName: 'complaint_status',
    default: ComplaintStatus.OPEN,
  })
  status: ComplaintStatus;

  @Column({ name: 'resolved_by', type: 'uuid', nullable: true })
  resolvedById: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'resolved_by' })
  resolvedBy: Relation<User> | null;

  @Column({ type: 'text', nullable: true })
  resolution: string | null;

  @Column({ name: 'refund_percent', type: 'smallint', nullable: true })
  refundPercent: number | null;

  @Column({
    name: 'deduction_amount',
    type: 'numeric',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  deductionAmount: number;

  @Column({
    name: 'deduction_settled',
    type: 'numeric',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  deductionSettled: number;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
