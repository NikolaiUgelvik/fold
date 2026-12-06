# Build the static site. Export dist/ with:
#   docker buildx build --target dist --output type=local,dest=<dir> .
FROM node:24.23.0-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM scratch AS dist
COPY --from=build /app/dist/ /
