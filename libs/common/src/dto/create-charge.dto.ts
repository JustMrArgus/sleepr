import {
  IsDefined,
  IsNotEmpty,
  IsNotEmptyObject,
  IsNumber,
  IsOptional,
  IsString,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CardDto } from './card.dto';
import { Type } from 'class-transformer';

export class CreateChargeDto {
  @ValidateIf((dto: CreateChargeDto) => !dto.cardToken)
  @IsDefined()
  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => CardDto)
  card?: CardDto;

  @ValidateIf((dto: CreateChargeDto) => !dto.card)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  cardToken?: string;

  @IsNumber()
  amount: number;
}
