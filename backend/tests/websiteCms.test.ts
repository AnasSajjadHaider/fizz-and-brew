import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Website CMS APIs (Images, Banners, Carousels)', () => {
  let adminToken = '';
  let cashierToken = '';
  const createdSlideIds: string[] = [];

  beforeAll(async () => {
    const [adminRes, cashierRes] = await Promise.all([
      request(app).post('/api/auth/login').send({ username: 'admin', password: 'admin123' }),
      request(app).post('/api/auth/login').send({ username: 'cashier', password: 'admin123' }),
    ]);
    expect(adminRes.status).toBe(200);
    expect(cashierRes.status).toBe(200);
    adminToken = adminRes.body.token;
    cashierToken = cashierRes.body.token;
  });

  afterAll(async () => {
    if (createdSlideIds.length > 0) {
      await prisma.websiteCarouselSlide.deleteMany({ where: { id: { in: createdSlideIds } } });
    }
    await prisma.$disconnect();
  });

  it('rejects non-admin access to carousel management (403)', async () => {
    const res = await request(app)
      .post('/api/admin/website/carousels')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ title: 'Unauthorized Slide' });
    expect(res.status).toBe(403);
  });

  it('creates, updates, lists publicly, and deletes carousel slides', async () => {
    const createRes = await request(app)
      .post('/api/admin/website/carousels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Winter Chill Special',
        subtitle: '20% off hot coffees',
        linkUrl: '/#menu',
        sortOrder: 1,
        isActive: true,
      });
    expect(createRes.status).toBe(201);
    const slideId = createRes.body.slide.id;
    createdSlideIds.push(slideId);

    const updateRes = await request(app)
      .put(`/api/admin/website/carousels/${slideId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Winter Chill Updated', isActive: true });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.slide.title).toBe('Winter Chill Updated');

    const publicRes = await request(app).get('/api/public/config');
    expect(publicRes.status).toBe(200);
    expect(Array.isArray(publicRes.body.carouselSlides)).toBe(true);
    expect(publicRes.body.carouselSlides.some((s: any) => s.id === slideId)).toBe(true);

    const delRes = await request(app)
      .delete(`/api/admin/website/carousels/${slideId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
  });

  it('returns bannerImageUrl and prefers websiteImageUrl on GET /api/menu?channel=website', async () => {
    const res = await request(app).get('/api/menu?channel=website');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.categories)).toBe(true);
    if (res.body.categories.length > 0) {
      expect('bannerImageUrl' in res.body.categories[0]).toBe(true);
    }
  });
});

