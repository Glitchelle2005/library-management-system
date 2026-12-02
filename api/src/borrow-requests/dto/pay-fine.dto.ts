import { IsIn, IsNotEmpty, IsString } from 'class-validator';

export class PayFineDto {
  @IsIn(['stripe', 'paystack'])
  provider: 'stripe' | 'paystack';

  @IsString()
  @IsNotEmpty()
  reference: string;
}
