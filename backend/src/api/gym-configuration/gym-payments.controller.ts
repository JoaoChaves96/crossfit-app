import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { GymOwnershipGuard } from '../../auth/guards/gym-ownership.guard';
import { GymStatusGuard } from '../../auth/guards/gym-status.guard';
import { Role } from '../../auth/decorators/role.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { MarkMembershipsPaidCommand } from '../../commands/gym-configuration/mark-memberships-paid.command';
import { MembershipPaymentResponseDto } from '../../commands/gym-configuration/dto/membership-payment-response.dto';
import { VoidPaymentCommand } from '../../commands/gym-configuration/void-payment.command';
import { MembershipPaymentsQueryService } from '../../queries/gym-configuration/membership-payments.service';
import { GymPaymentsMonthResponseDto } from '../../queries/gym-configuration/dto/gym-payments-month-response.dto';
import { VoidPaymentRequestDto } from './dto/void-payment-request.dto';
import { MarkMembershipsPaidRequestDto } from './dto/mark-memberships-paid-request.dto';

@Controller('/api/gyms/:gymId/payments')
@ApiTags('Gym Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, GymOwnershipGuard, RolesGuard, GymStatusGuard)
export class GymPaymentsController {
  constructor(
    @Inject(CommandBus) private readonly commandBus: CommandBus,
    private readonly membershipPaymentsQueryService: MembershipPaymentsQueryService,
  ) {}

  /**
   * Payments of one calendar month (Gym Owner only)
   *
   * **Postconditions:**
   * - The month is the gym's own calendar month; payments newest first,
   *   voided ones listed but left out of totalCents
   */
  @Get()
  @Role('owner')
  @ApiOperation({
    summary: 'List the gym payments of a month',
    description:
      'Payments whose paidAt falls in the given month of the gym timezone, newest first, with the total of non-voided payments in euro cents. Gym owners only.',
  })
  @ApiParam({ name: 'gymId', description: 'Gym ID' })
  @ApiQuery({ name: 'month', description: 'Calendar month, YYYY-MM', example: '2026-12' })
  @ApiResponse({ status: 200, description: 'Month payments and total', type: GymPaymentsMonthResponseDto })
  @ApiResponse({ status: 400, description: 'month is missing or not YYYY-MM' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required or wrong gym' })
  async getMonth(
    @Param('gymId') gymId: string,
    @Query('month') month: string,
  ): Promise<GymPaymentsMonthResponseDto> {
    return this.membershipPaymentsQueryService.getMonth(gymId, month ?? '');
  }

  /**
   * Mark several members paid (Gym Owner only)
   *
   * **Postconditions:**
   * - All members are moved and recorded, or none is (one transaction)
   * - Repeating the batch key returns the earlier records
   */
  @Post('batch')
  @Role('owner')
  @ApiOperation({
    summary: 'Mark several members paid',
    description:
      'Records one payment per member (1 to 200) with a shared method and date, each at the plan price. All-or-nothing; idempotent on idempotencyKey. Gym owners only.',
  })
  @ApiParam({ name: 'gymId', description: 'Gym ID' })
  @ApiBody({ type: MarkMembershipsPaidRequestDto })
  @ApiResponse({
    status: 201,
    description: 'Payments recorded (or the earlier records for a repeated key)',
    type: [MembershipPaymentResponseDto],
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid body, duplicate ids, paidAt in the future or too old',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required or wrong gym' })
  @ApiResponse({ status: 404, description: 'Membership or membership plan not found' })
  async markPaidBatch(
    @Param('gymId') gymId: string,
    @Body(ValidationPipe) body: MarkMembershipsPaidRequestDto,
    @CurrentUser() userId: string,
  ): Promise<MembershipPaymentResponseDto[]> {
    return this.commandBus.execute(
      new MarkMembershipsPaidCommand(
        userId,
        gymId,
        body.membershipIds,
        body.method,
        body.idempotencyKey,
        body.paidAt ? new Date(body.paidAt) : undefined,
      ),
    );
  }

  /**
   * Void a recorded payment (Gym Owner only)
   *
   * **Postconditions:**
   * - The record stays, marked voided; the plan expiry returns to its value before the payment
   * - Nothing changes if the expiry has moved on or the plan row was superseded
   */
  @Post(':paymentId/void')
  @Role('owner')
  @ApiOperation({
    summary: 'Void a recorded payment',
    description:
      'Marks the payment voided and rewinds the plan expiry to the period start. Refused (409) if already voided, if a later payment or edit moved the expiry, or if the plan row was superseded. Gym owners only.',
  })
  @ApiParam({ name: 'gymId', description: 'Gym ID' })
  @ApiParam({ name: 'paymentId', description: 'Payment ID' })
  @ApiBody({ type: VoidPaymentRequestDto })
  @ApiResponse({ status: 201, description: 'Payment voided', type: MembershipPaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Reason longer than 200 characters' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required or wrong gym' })
  @ApiResponse({ status: 404, description: 'Payment not found in this gym' })
  @ApiResponse({ status: 409, description: 'Already voided, expiry moved on, or plan superseded' })
  async voidPayment(
    @Param('gymId') gymId: string,
    @Param('paymentId') paymentId: string,
    @Body(ValidationPipe) body: VoidPaymentRequestDto,
    @CurrentUser() userId: string,
  ): Promise<MembershipPaymentResponseDto> {
    return this.commandBus.execute(
      new VoidPaymentCommand(userId, gymId, paymentId, body.reason),
    );
  }
}
