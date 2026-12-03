// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock the API service to prevent real API calls during tests
vi.mock('./services/api', () => ({
  createUser: vi.fn(async (username, email, password) => ({
    success: true,
    message: 'Account created successfully',
    id: '123',
    username,
    email,
  })),
  loginUser: vi.fn(async (username, password) => ({
    success: true,
    message: 'Login successful',
    username,
    email: `${username}@test.com`,
    token: 'mock-jwt-token-123',
  })),
  changePassword: vi.fn(async (username) => ({
    success: true,
    message: 'Password changed',
    username,
    token: 'mock-jwt-token-456',
  })),
  resetUserPassword: vi.fn(async (username) => ({
    success: true,
    data: { username, temporaryPassword: 'abcd-efgh-jkmn' },
  })),
  validateToken: vi.fn((token) => {
    if (!token) return false;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return false;
      const payload = JSON.parse(atob(parts[1]));
      const now = Math.floor(Date.now() / 1000);
      return payload.exp > now;
    } catch (error) {
      return false;
    }
  }),
  logoutUser: vi.fn(async () => ({
    success: true,
    message: 'Logged out successfully',
  })),
  getCurrentUser: vi.fn(async () => ({ success: false })),
  getAvailablePermissions: vi.fn(async () => ({ success: true, data: [] })),
  createPermission: vi.fn(async () => ({ success: true, data: {} })),
  deletePermission: vi.fn(async () => ({ success: true })),
  getAdminUsers: vi.fn(async () => ({ success: true, data: [] })),
  setUserPermissions: vi.fn(async () => ({ success: true, data: {} })),
  joenetRequest: vi.fn(async () => ({ success: true, status: 200, data: [] })),
  updateUserProfile: vi.fn(async (updates) => ({
    success: true,
    message: 'Profile updated successfully',
    username: updates.username,
    email: updates.email,
  })),
}));

// Also mock mockApi for backward compatibility (in case it's still imported)
vi.mock('./services/mockApi', () => ({
  mockApi: {
    createUser: vi.fn(async (username, email, password) => ({
      success: true,
      username,
      email,
    })),
    login: vi.fn(async (username, password) => ({
      success: true,
      username,
      email: `${username}@test.com`,
      token: 'mock-token',
    })),
    validateToken: vi.fn(() => true),
    logout: vi.fn(async () => ({ success: true })),
    joenetRequest: vi.fn(async () => ({ success: true, status: 200, data: [] })),
  },
}));

