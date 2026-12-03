import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { configureApp } from "./configureApp";

async function startServer(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle("Asset Lens API").setVersion("1.0").build(),
  );
  SwaggerModule.setup("docs", app, document);
  await app.listen(process.env.PORT ?? 3001, process.env.HOST ?? "127.0.0.1");
}

void startServer();
