import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig } from '../../config/app.config.js';
import { AgenciesModule } from '../agencies/agencies.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { GroupDeparturesModule } from '../group-departures/group-departures.module.js';
import { GuidesModule } from '../guides/guides.module.js';
import { StrikesModule } from '../strikes/strikes.module.js';
import { BookingCancellationService } from './application/booking-cancellation.service.js';
import { BookingCompletionService } from './application/booking-completion.service.js';
import { BookingPaymentsService } from './application/booking-payments.service.js';
import { ComplaintsService } from './application/complaints.service.js';
import { DepartureLifecycleService } from './application/departure-lifecycle.service.js';
import { DisputeResolutionService } from './application/dispute-resolution.service.js';
import { PayoutsService } from './application/payouts.service.js';
import { COMPLAINT_REPOSITORY } from './application/ports/complaint.repository.js';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from './application/ports/payment-gateway.port.js';
import { PAYMENT_REPOSITORY } from './application/ports/payment.repository.js';
import { PAYOUT_REPOSITORY } from './application/ports/payout.repository.js';
import {
  PAYMENT_TERMS,
  PROVIDER_DIRECTORY,
  type PaymentTerms,
} from './application/ports/provider-directory.port.js';
import {
  CANCELLATION_CASES,
  PENALTY_SETTLEMENT,
  STRIKE_ISSUER,
} from './application/ports/sanctions.port.js';
import { RescheduleRejectionService } from './application/reschedule-rejection.service.js';
import { SuspendedGuideBookingsService } from './application/suspended-guide-bookings.service.js';
import { ComplaintRepositoryAdapter } from './infrastructure/adapters/complaint-repository.adapter.js';
import { ProviderDirectoryAdapter } from './infrastructure/adapters/provider-directory.adapter.js';
import {
  CancellationCasesAdapter,
  PenaltySettlementAdapter,
  StrikeIssuerAdapter,
} from './infrastructure/adapters/sanctions.adapters.js';
import { AdminDisputesController } from './infrastructure/http/admin-disputes.controller.js';
import { BookingCancellationController } from './infrastructure/http/booking-cancellation.controller.js';
import { BookingPaymentsController } from './infrastructure/http/booking-payments.controller.js';
import { ComplaintsController } from './infrastructure/http/complaints.controller.js';
import { DepartureCancellationController } from './infrastructure/http/departure-cancellation.controller.js';
import { PayoutsController } from './infrastructure/http/payouts.controller.js';
import { RescheduleRejectionController } from './infrastructure/http/reschedule-rejection.controller.js';
import { FakePaymentGateway } from './infrastructure/payment/fake-payment.gateway.js';
import { PayPalPaymentGateway } from './infrastructure/payment/paypal-payment.gateway.js';
import { Payment } from './infrastructure/persistence/payment.entity.js';
import { Payout } from './infrastructure/persistence/payout.entity.js';
import { Refund } from './infrastructure/persistence/refund.entity.js';
import { TypeOrmPaymentRepository } from './infrastructure/persistence/typeorm-payment.repository.js';
import { TypeOrmPayoutRepository } from './infrastructure/persistence/typeorm-payout.repository.js';
import {
  BookingCompletionScheduler,
  DepartureLifecycleScheduler,
  SuspendedGuideBookingsScheduler,
} from './infrastructure/scheduling/payment-schedulers.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, Refund, Payout]),
    BookingsModule,
    GuidesModule,
    AgenciesModule,
    GroupDeparturesModule,
    StrikesModule,
  ],
  controllers: [
    BookingPaymentsController,
    BookingCancellationController,
    DepartureCancellationController,
    PayoutsController,
    AdminDisputesController,
    RescheduleRejectionController,
    ComplaintsController,
  ],
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      inject: [AppConfig],
      useFactory: (config: AppConfig): PaymentGateway =>
        config.payments.driver === 'paypal'
          ? new PayPalPaymentGateway({
              ...config.payments.paypal,
              returnUrl: config.payments.returnUrl,
              cancelUrl: config.payments.cancelUrl,
            })
          : new FakePaymentGateway(config.payments.returnUrl),
    },
    {
      provide: PAYMENT_TERMS,
      inject: [AppConfig],
      useFactory: (config: AppConfig): PaymentTerms => ({
        version: config.payments.termsVersion,
      }),
    },
    { provide: PAYMENT_REPOSITORY, useClass: TypeOrmPaymentRepository },
    { provide: PAYOUT_REPOSITORY, useClass: TypeOrmPayoutRepository },
    { provide: COMPLAINT_REPOSITORY, useClass: ComplaintRepositoryAdapter },
    { provide: PROVIDER_DIRECTORY, useClass: ProviderDirectoryAdapter },
    { provide: STRIKE_ISSUER, useClass: StrikeIssuerAdapter },
    { provide: PENALTY_SETTLEMENT, useClass: PenaltySettlementAdapter },
    { provide: CANCELLATION_CASES, useClass: CancellationCasesAdapter },
    PayoutsService,
    BookingPaymentsService,
    BookingCancellationService,
    BookingCompletionService,
    DepartureLifecycleService,
    SuspendedGuideBookingsService,
    DisputeResolutionService,
    RescheduleRejectionService,
    ComplaintsService,
    BookingCompletionScheduler,
    DepartureLifecycleScheduler,
    SuspendedGuideBookingsScheduler,
  ],
})
export class PaymentsModule {}
