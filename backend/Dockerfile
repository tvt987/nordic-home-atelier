# syntax=docker/dockerfile:1.7

FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build
WORKDIR /src

COPY NordicAtelier.sln ./
COPY src/NordicAtelier.Domain/NordicAtelier.Domain.csproj src/NordicAtelier.Domain/
COPY src/NordicAtelier.Api/NordicAtelier.Api.csproj src/NordicAtelier.Api/
COPY tests/NordicAtelier.Api.Tests/NordicAtelier.Api.Tests.csproj tests/NordicAtelier.Api.Tests/

RUN dotnet restore NordicAtelier.sln

COPY src ./src
COPY tests ./tests

RUN dotnet test NordicAtelier.sln --configuration Release --no-restore
RUN dotnet publish src/NordicAtelier.Api/NordicAtelier.Api.csproj \
    --configuration Release \
    --no-restore \
    -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_EnableDiagnostics=0

COPY --from=build /app/publish ./

USER $APP_UID
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health > /dev/null || exit 1

ENTRYPOINT ["dotnet", "NordicAtelier.Api.dll"]
