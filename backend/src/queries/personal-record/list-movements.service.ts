import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MovementEntity } from '../../domain/personal-record/entities/movement.entity';
import { ListMovementsResponseDto } from '../../api/personal-record/dto/list-movements-response.dto';
import { MovementDto } from '../../api/personal-record/dto/movement.dto';

@Injectable()
export class ListMovementsService {
  constructor(
    @InjectRepository(MovementEntity)
    private readonly movementRepository: Repository<MovementEntity>,
  ) {}

  /**
   * List all movements in the catalogue, optionally filtered by category
   */
  async listMovements(
    category?: 'weightlifting' | 'girls' | 'heroes',
  ): Promise<ListMovementsResponseDto> {
    const query = this.movementRepository.createQueryBuilder('m');

    if (category) {
      query.where('m.category = :category', { category });
    }

    const [movements, total] = await query
      .orderBy('m.name', 'ASC')
      .getManyAndCount();

    const movementDtos: MovementDto[] = movements.map((m) => ({
      id: m.id,
      name: m.name,
      category: m.category,
      scoreType: m.scoreType,
      description: m.description,
    }));

    return {
      movements: movementDtos,
      total,
    };
  }
}
