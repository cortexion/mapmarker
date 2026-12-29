import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ClientIpService } from '../common/ip/client-ip.service.js';
import { CreateMapDto } from './dto/create-map.dto.js';
import { CreateMarkerDto } from './dto/create-marker.dto.js';
import { MapSlugParamsDto, MarkerParamsDto } from './dto/map-params.dto.js';
import { UpdateMarkerDto } from './dto/update-marker.dto.js';
import { MapsService } from './maps.service.js';

@Controller('maps')
export class MapsController {
  constructor(
    private readonly mapsService: MapsService,
    private readonly clientIpService: ClientIpService,
  ) {}

  @Post()
  createMap(@Body() dto: CreateMapDto, @Req() request: Request) {
    return this.mapsService.createMap(dto, this.clientIpService.getClientIp(request));
  }

  @Get()
  findAll(@Req() request: Request) {
    return this.mapsService.findAll(this.clientIpService.getClientIp(request));
  }

  @Get(':slug')
  findOne(@Param() params: MapSlugParamsDto, @Req() request: Request) {
    return this.mapsService.findOne(params.slug, this.clientIpService.getClientIp(request));
  }

  @Post(':slug/markers')
  createMarker(
    @Param() params: MapSlugParamsDto,
    @Body() dto: CreateMarkerDto,
    @Req() request: Request,
  ) {
    return this.mapsService.createMarker(
      params.slug,
      dto,
      this.clientIpService.getClientIp(request),
    );
  }

  @Patch(':slug/markers/:markerId')
  updateMarker(
    @Param() params: MarkerParamsDto,
    @Body() dto: UpdateMarkerDto,
    @Req() request: Request,
  ) {
    return this.mapsService.updateMarker(
      params.slug,
      params.markerId,
      dto,
      this.clientIpService.getClientIp(request),
    );
  }

  @Delete(':slug')
  deleteMap(@Param() params: MapSlugParamsDto, @Req() request: Request) {
    return this.mapsService.deleteMap(params.slug, this.clientIpService.getClientIp(request));
  }

  @Delete(':slug/markers/:markerId')
  deleteMarker(@Param() params: MarkerParamsDto, @Req() request: Request) {
    return this.mapsService.deleteMarker(
      params.slug,
      params.markerId,
      this.clientIpService.getClientIp(request),
    );
  }
}
