# Tiro por posición

Planilla de entrenamiento de tiro de básquet: metidos e intentados por posición (tiros de 2, de 2 picando, de 3 y libres) y trabajo cerca del aro con cada mano. Calcula porcentajes, rangos, nivel, racha e insignias, y tiene un modo cancha para anotar cada tiro con un toque.

Los datos se guardan en el teléfono y la app funciona sin internet. Desde «Tus datos» se puede exportar e importar una copia de seguridad.

## Instalarla en el iPhone

1. Abrí la dirección de GitHub Pages del repositorio en **Safari**.
2. Tocá **Compartir** y elegí **Agregar a inicio**.

## Estructura

- `www/`: la app web (HTML, JS, manifiesto, service worker e íconos). Es lo que se publica en GitHub Pages.
- `android/`: proyecto Android generado con Capacitor, para compilar un APK.
- `assets/`: íconos de origen para generar los de Android.

## Compilar el APK de Android

```sh
npm install
npx cap sync android
cd android && ./gradlew assembleRelease
```

Para firmar, crear `keystore/keystore.properties` (con `storeFile`, `storePassword`, `keyAlias` y `keyPassword`). Esa carpeta no se sube al repositorio.
