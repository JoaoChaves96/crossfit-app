import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ListPersonalRecordsService } from './list-personal-records.service';
import { PersonalRecordEntity } from '../../domain/personal-record/entities/personal-record.entity';
import { MovementEntity } from '../../domain/personal-record/entities/movement.entity';
import { v4 as uuid } from 'uuid';

describe('ListPersonalRecordsService', () => {
  let service: ListPersonalRecordsService;
  let recordRepository: Repository<PersonalRecordEntity>;
  let movementRepository: Repository<MovementEntity>;

  const userId = uuid();
  const movementId = uuid();

  const backSquat: MovementEntity = {
    id: movementId,
    name: 'Back Squat',
    category: 'weightlifting',
    scoreType: 'load',
    description: null,
    records: [],
  };

  const fran: MovementEntity = {
    id: uuid(),
    name: 'Fran',
    category: 'girls',
    scoreType: 'time',
    description: null,
    records: [],
  };

  const cindy: MovementEntity = {
    id: uuid(),
    name: 'Cindy',
    category: 'girls',
    scoreType: 'rounds_reps',
    description: null,
    records: [],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListPersonalRecordsService,
        {
          provide: getRepositoryToken(PersonalRecordEntity),
          useClass: Repository,
        },
        {
          provide: getRepositoryToken(MovementEntity),
          useClass: Repository,
        },
      ],
    }).compile();

    service = module.get<ListPersonalRecordsService>(
      ListPersonalRecordsService,
    );
    recordRepository = module.get<Repository<PersonalRecordEntity>>(
      getRepositoryToken(PersonalRecordEntity),
    );
    movementRepository = module.get<Repository<MovementEntity>>(
      getRepositoryToken(MovementEntity),
    );
  });

  describe('best result for load (lifts)', () => {
    it('should return highest weight', async () => {
      const record1 = new PersonalRecordEntity();
      record1.id = uuid();
      record1.userId = userId;
      record1.movementId = movementId;
      record1.reps = 5;
      record1.weightKg = 100;
      record1.loggedAt = new Date('2026-11-01');
      record1.movement = backSquat;

      const record2 = new PersonalRecordEntity();
      record2.id = uuid();
      record2.userId = userId;
      record2.movementId = movementId;
      record2.reps = 3;
      record2.weightKg = 110;
      record2.loggedAt = new Date('2026-11-02');
      record2.movement = backSquat;

      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([record2, record1]),
      };

      jest
        .spyOn(recordRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const result = await service.listRecords(userId);

      expect(result.records).toHaveLength(1);
      expect(result.records[0].bestResult.weightKg).toBe(110);
      expect(result.records[0].bestResult.reps).toBe(3);
    });

    it('should compute estimated 1RM using Epley formula', async () => {
      const record = new PersonalRecordEntity();
      record.id = uuid();
      record.userId = userId;
      record.movementId = movementId;
      record.reps = 5;
      record.weightKg = 100;
      record.loggedAt = new Date();
      record.movement = backSquat;

      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([record]),
      };

      jest
        .spyOn(recordRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const result = await service.listRecords(userId);

      // Epley: 100 * (1 + 5/30) = 100 * 1.1667 = 116.67
      expect(result.records[0].bestResult.estimated1RM).toBe(116.7);
    });

    it('should use true 1RM when reps === 1', async () => {
      const record = new PersonalRecordEntity();
      record.id = uuid();
      record.userId = userId;
      record.movementId = movementId;
      record.reps = 1;
      record.weightKg = 150;
      record.loggedAt = new Date();
      record.movement = backSquat;

      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([record]),
      };

      jest
        .spyOn(recordRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const result = await service.listRecords(userId);

      expect(result.records[0].bestResult.estimated1RM).toBe(150);
    });
  });

  describe('best result for time', () => {
    it('should return lowest time', async () => {
      const record1 = new PersonalRecordEntity();
      record1.id = uuid();
      record1.userId = userId;
      record1.movementId = fran.id;
      record1.scaling = 'rx';
      record1.timeSeconds = 300;
      record1.loggedAt = new Date('2026-11-01');
      record1.movement = fran;

      const record2 = new PersonalRecordEntity();
      record2.id = uuid();
      record2.userId = userId;
      record2.movementId = fran.id;
      record2.scaling = 'rx';
      record2.timeSeconds = 250;
      record2.loggedAt = new Date('2026-11-02');
      record2.movement = fran;

      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([record2, record1]),
      };

      jest
        .spyOn(recordRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const result = await service.listRecords(userId);

      expect(result.records[0].bestResult.timeSeconds).toBe(250);
    });

    it('should prefer RX over scaled when time is equal', async () => {
      const record1 = new PersonalRecordEntity();
      record1.id = uuid();
      record1.userId = userId;
      record1.movementId = fran.id;
      record1.scaling = 'scaled';
      record1.timeSeconds = 300;
      record1.loggedAt = new Date('2026-11-01');
      record1.movement = fran;

      const record2 = new PersonalRecordEntity();
      record2.id = uuid();
      record2.userId = userId;
      record2.movementId = fran.id;
      record2.scaling = 'rx';
      record2.timeSeconds = 300;
      record2.loggedAt = new Date('2026-11-02');
      record2.movement = fran;

      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([record2, record1]),
      };

      jest
        .spyOn(recordRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const result = await service.listRecords(userId);

      expect(result.records[0].bestResult.scaling).toBe('rx');
    });
  });

  describe('best result for rounds+reps', () => {
    it('should return most rounds', async () => {
      const record1 = new PersonalRecordEntity();
      record1.id = uuid();
      record1.userId = userId;
      record1.movementId = cindy.id;
      record1.scaling = 'rx';
      record1.rounds = 10;
      record1.repsInFinal = 0;
      record1.loggedAt = new Date('2026-11-01');
      record1.movement = cindy;

      const record2 = new PersonalRecordEntity();
      record2.id = uuid();
      record2.userId = userId;
      record2.movementId = cindy.id;
      record2.scaling = 'rx';
      record2.rounds = 11;
      record2.repsInFinal = 5;
      record2.loggedAt = new Date('2026-11-02');
      record2.movement = cindy;

      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([record2, record1]),
      };

      jest
        .spyOn(recordRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const result = await service.listRecords(userId);

      expect(result.records[0].bestResult.rounds).toBe(11);
    });

    it('should return most reps in final round when rounds are equal', async () => {
      const record1 = new PersonalRecordEntity();
      record1.id = uuid();
      record1.userId = userId;
      record1.movementId = cindy.id;
      record1.scaling = 'rx';
      record1.rounds = 10;
      record1.repsInFinal = 3;
      record1.loggedAt = new Date('2026-11-01');
      record1.movement = cindy;

      const record2 = new PersonalRecordEntity();
      record2.id = uuid();
      record2.userId = userId;
      record2.movementId = cindy.id;
      record2.scaling = 'rx';
      record2.rounds = 10;
      record2.repsInFinal = 8;
      record2.loggedAt = new Date('2026-11-02');
      record2.movement = cindy;

      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([record2, record1]),
      };

      jest
        .spyOn(recordRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const result = await service.listRecords(userId);

      expect(result.records[0].bestResult.repsInFinal).toBe(8);
    });
  });
});
