import { PartialType } from '@nestjs/swagger';
import { CreateMeasurePointDto } from './create-measure-point.dto';

export class UpdateMeasurePointDto extends PartialType(CreateMeasurePointDto) {}
