import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';

/**
 * AppModule - 应用根模�? * 各业务模块按功能逐步在此注册
 */
@Module({
  imports: [
    // 全局配置模块，读�?.env 文件
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // 全局数据库模�?    PrismaModule,

    // 认证模块
    AuthModule,
  ],
})
export class AppModule {}
