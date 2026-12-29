import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  Map as PrismaMap,
  Marker as PrismaMarker,
  Prisma,
} from '../generated/prisma/client.js';
import {
  canCreateMarkerOnMap,
  canDeleteMap,
  canModifyMarker,
  canViewMap,
} from '../common/ownership/ownership.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MapRegion } from '../common/dto/map-region.js';
import { CreateMapDto } from './dto/create-map.dto.js';
import { CreateMarkerDto } from './dto/create-marker.dto.js';
import { UpdateMarkerDto } from './dto/update-marker.dto.js';
import {
  toMapDetailResponseDto,
  toMapResponseDto,
  toMapSummaryResponseDto,
} from '../common/dto/map-response.dto.js';
import { toMarkerResponseDto } from '../common/dto/marker-response.dto.js';
import type { SuccessResponseDto } from '../common/dto/success-response.dto.js';

@Injectable()
export class MapsService {
  constructor(private readonly prisma: PrismaService) {}

  async createMap(dto: CreateMapDto, creatorIP: string) {
    try {
      const map = await this.prisma.createMap({
        name: dto.name,
        creatorIP,
        region: dto.region ?? MapRegion.Finland,
      });

      return toMapResponseDto(map, creatorIP);
    } catch (error) {
      if (getPrismaCode(error) === 'P2002') {
        throw new ConflictException();
      }

      throw error;
    }
  }

  async findAll(requesterIP: string) {
    const maps = await this.prisma.map.findMany({
      where: { deletedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { _count: { select: { markers: true } } },
    });

    return maps.map((map) => toMapSummaryResponseDto(map, requesterIP));
  }

  async findOne(slug: string, requesterIP: string) {
    const map = await this.prisma.map.findFirst({
      where: { slug, deletedAt: null },
      include: { markers: true },
    });

    if (!map || !canViewMap(map)) {
      throw new NotFoundException();
    }

    return toMapDetailResponseDto(map, requesterIP);
  }

  async createMarker(slug: string, dto: CreateMarkerDto, creatorIP: string) {
    const map = await this.findActiveMap(slug);
    if (!canCreateMarkerOnMap(map)) {
      throw new NotFoundException();
    }

    try {
      const marker = await this.prisma.marker.create({
        data: {
          name: dto.name,
          lat: dto.lat,
          lng: dto.lng,
          creatorIP,
          mapId: map.id,
        },
      });

      return toMarkerResponseDto(marker, map.creatorIP, creatorIP);
    } catch (error) {
      if (getPrismaCode(error) === 'P2003') {
        throw new NotFoundException();
      }
      if (getPrismaCode(error) === 'P2002') {
        throw new ConflictException();
      }

      throw error;
    }
  }

  async updateMarker(slug: string, markerId: string, dto: UpdateMarkerDto, requesterIP: string) {
    if (dto.name === undefined && dto.lat === undefined && dto.lng === undefined) {
      throw new BadRequestException();
    }

    const map = await this.findActiveMap(slug);
    const marker = await this.findMarkerInMap(markerId, map.id);
    if (!canModifyMarker(marker, map.creatorIP, requesterIP)) {
      throw new ForbiddenException();
    }

    const data: Prisma.MarkerUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.lat !== undefined) data.lat = dto.lat;
    if (dto.lng !== undefined) data.lng = dto.lng;

    try {
      const updatedMarker = await this.prisma.marker.update({
        where: { id: marker.id },
        data,
      });

      return toMarkerResponseDto(updatedMarker, map.creatorIP, requesterIP);
    } catch (error) {
      if (getPrismaCode(error) === 'P2025') {
        throw new NotFoundException();
      }
      if (getPrismaCode(error) === 'P2002') {
        throw new ConflictException();
      }

      throw error;
    }
  }

  async deleteMap(slug: string, requesterIP: string): Promise<SuccessResponseDto> {
    const map = await this.findActiveMap(slug);
    if (!canDeleteMap(map, requesterIP)) {
      throw new ForbiddenException();
    }

    const result = await this.prisma.map.updateMany({
      where: { id: map.id, creatorIP: requesterIP, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    if (result.count === 0) {
      throw new NotFoundException();
    }

    return { success: true };
  }

  async deleteMarker(
    slug: string,
    markerId: string,
    requesterIP: string,
  ): Promise<SuccessResponseDto> {
    const map = await this.findActiveMap(slug);
    const marker = await this.findMarkerInMap(markerId, map.id);
    if (!canModifyMarker(marker, map.creatorIP, requesterIP)) {
      throw new ForbiddenException();
    }

    try {
      await this.prisma.marker.delete({ where: { id: marker.id } });
    } catch (error) {
      if (getPrismaCode(error) === 'P2025') {
        throw new NotFoundException();
      }

      throw error;
    }

    return { success: true };
  }

  private async findActiveMap(slug: string): Promise<PrismaMap> {
    const map = await this.prisma.map.findFirst({
      where: { slug, deletedAt: null },
    });

    if (!map || !canViewMap(map)) {
      throw new NotFoundException();
    }

    return map;
  }

  private async findMarkerInMap(markerId: string, mapId: string): Promise<PrismaMarker> {
    const marker = await this.prisma.marker.findFirst({
      where: { id: markerId, mapId },
    });

    if (!marker) {
      throw new NotFoundException();
    }

    return marker;
  }
}

function getPrismaCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined;
  }

  return typeof error.code === 'string' ? error.code : undefined;
}
