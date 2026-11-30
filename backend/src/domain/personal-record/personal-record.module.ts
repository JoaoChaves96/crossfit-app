import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MovementEntity } from './entities/movement.entity';
import { PersonalRecordEntity } from './entities/personal-record.entity';
import { CreatePersonalRecordHandler } from '../../commands/personal-record/handlers/create-personal-record.handler';
import { EditPersonalRecordHandler } from '../../commands/personal-record/handlers/edit-personal-record.handler';
import { DeletePersonalRecordHandler } from '../../commands/personal-record/handlers/delete-personal-record.handler';

@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([MovementEntity, PersonalRecordEntity]),
  ],
  providers: [
    CreatePersonalRecordHandler,
    EditPersonalRecordHandler,
    DeletePersonalRecordHandler,
  ],
  exports: [TypeOrmModule],
})
export class PersonalRecordModule {}
