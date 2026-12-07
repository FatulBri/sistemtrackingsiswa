# Migrasi Database

Gunakan Prisma untuk membuat dan menerapkan migration:

```bash
npx prisma migrate dev --name init
npx prisma db seed
```

Untuk deployment Vercel / database produksi:

```bash
npx prisma migrate deploy
npx prisma db seed
```
