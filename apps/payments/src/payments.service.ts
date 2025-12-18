import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import {
  CreateChargeDto,
  NOTIFICATIONS_SERVICE,
  PaymentsCreateChargeDto,
} from '@app/common';
import { ClientProxy } from '@nestjs/microservices';

const STRIPE_TEST_CARD_TOKENS: Record<string, string> = {
  '4242424242424242': 'tok_visa',
  '5555555555554444': 'tok_mastercard',
  '378282246310005': 'tok_amex',
  '6011111111111117': 'tok_discover',
  '4000000000009995': 'tok_chargeDeclined',
  '4000000000003220': 'tok_chargeDeclined_insufficient_funds',
};

@Injectable()
export class PaymentsService {
  private readonly stripe: Stripe;

  constructor(
    private readonly configService: ConfigService,
    @Inject(NOTIFICATIONS_SERVICE)
    private readonly notificationsService: ClientProxy,
  ) {
    const key = this.configService.get<string>('STRIPE_SECRET_KEY');
    if (!key) {
      throw new Error('STRIPE_SECRET_KEY is not defined');
    }

    this.stripe = new Stripe(key, {
      apiVersion: '2025-12-15.clover',
    });
  }

  private normalizeCardNumber(number: string): string {
    return number.replace(/\s+/g, '');
  }

  private resolveTokenFromCard(card?: CreateChargeDto['card']): string | null {
    if (!card) {
      return null;
    }

    const normalized = this.normalizeCardNumber(card.number);
    const token = STRIPE_TEST_CARD_TOKENS[normalized];

    if (!token) {
      throw new BadRequestException(
        'Unsupported card number. Provide a Stripe test token via charge.cardToken instead.',
      );
    }

    return token;
  }

  async createCharge({
    card,
    cardToken,
    amount,
    email,
  }: PaymentsCreateChargeDto) {
    const token = cardToken ?? this.resolveTokenFromCard(card);

    if (!token) {
      throw new BadRequestException(
        'Either card or cardToken must be provided to create a charge.',
      );
    }

    const paymentMethod = await this.stripe.paymentMethods.create({
      type: 'card',
      card: { token },
    });

    const paymentIntent = await this.stripe.paymentIntents.create({
      payment_method: paymentMethod.id,
      amount: Math.round(amount * 100),
      confirm: true,
      payment_method_types: ['card'],
      currency: 'usd',
    });

    if (email) {
      this.notificationsService.emit('notify_email', {
        email,
        text: `Your payment of $${amount} has completed successfully`,
      });
    }

    return paymentIntent;
  }
}
