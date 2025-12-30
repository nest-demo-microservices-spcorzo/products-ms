import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PrismaService } from './prisma.service';
import { PaginateResultsDto } from './dto/paginate-results.dto';
import { RpcException } from '@nestjs/microservices';

@Injectable()
export class ProductsService {
  constructor(private prismaService: PrismaService) {}

  async create(createProductDto: CreateProductDto) {
    const product = await this.prismaService.product.create({
      data: createProductDto,
    });
    return product;
  }

  async findAll(paginateResultsDto: PaginateResultsDto) {
    const { limit, page } = paginateResultsDto;

    const totalPages = await this.prismaService.product.count();
    const lastPage = Math.ceil(totalPages / (limit || 10));

    const products = await this.prismaService.product.findMany({
      take: limit || 10,
      skip: (page - 1) * (limit || 10) || 0,
      orderBy: {
        createdAt: 'desc',
      },
      where: { available: true },
    });

    return {
      data: products,
      meta: { currentPage: page, total: totalPages, lastPage },
    };
  }

  async findOne(id: number) {
    const product = await this.prismaService.product.findUnique({
      where: { id, available: true },
    });

    if (!product) {
      throw new RpcException({
        message: `Product with id ${id} not found`,
        status: HttpStatus.BAD_REQUEST,
      });
    }

    return product;
  }

  async update(id: number, updateProductDto: UpdateProductDto) {
    const { id: _, ...updateData } = updateProductDto;
    const product = await this.prismaService.product.update({
      where: { id },
      data: updateData,
    });
    return product;
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prismaService.product.update({
      where: { id },
      data: { available: false },
    });
    return { message: `Product with id ${id} removed successfully` };
  }

  async validateProducts(ids: number[]) {
    const uniqueIds = Array.from(new Set(ids));
    const products = await this.prismaService.product.findMany({
      where: {
        id: { in: uniqueIds },
        available: true,
      },
    });

    if (products.length !== uniqueIds.length) {
      throw new RpcException({
        message: 'One or more products are invalid or unavailable',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    return products;
  }
}
