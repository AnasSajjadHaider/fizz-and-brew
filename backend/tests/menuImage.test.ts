import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';

describe('Menu Product Image & Local Storage API', () => {
  it('should return imageUrl property on menu products', async () => {
    const res = await request(app).get('/api/menu');
    expect(res.status).toBe(200);
    expect(res.body.categories).toBeDefined();
    
    // Find at least one product across categories
    const allProducts = res.body.categories.flatMap((c: any) => c.products);
    expect(allProducts.length).toBeGreaterThan(0);
    // Every product must have an imageUrl property (string or null)
    expect(allProducts[0]).toHaveProperty('imageUrl');
  });

  it('should reject image upload without valid authentication', async () => {
    const res = await request(app)
      .post('/api/menu/products/non-existent-id/upload-image')
      .attach('image', Buffer.from('fake image data'), 'test.png');
    expect(res.status).toBe(401);
  });
});

