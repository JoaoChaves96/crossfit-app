import { ICommand } from '@nestjs/cqrs';
import { EditFollowingSeriesDto } from './dto/edit-following-series.dto';

export class EditFollowingSeriesCommand implements ICommand {
  constructor(
    readonly gymId: string,
    readonly classId: string,
    readonly patch: EditFollowingSeriesDto,
  ) {}
}
