# API Endpoints

## Public

- `POST /api/store/bootstrap` - public catalog
- `POST /api/store/login` - customer login
- `POST /api/store/register` - customer registration

## Customer-protected

- `POST /api/store/cart_save`
- `POST /api/store/prefs_save`
- `POST /api/store/profile_save`
- `POST /api/store/address_save`
- `POST /api/store/password_change`
- `POST /api/store/place_order`
- `POST /api/store/logout`
- `GET /api/auth/me`
- `GET /api/users/me`

## Administrator-protected

- `POST /api/admin/login`
- `POST /api/admin/bootstrap`
- `POST /api/admin/logout`
- Product, inventory, category, order, receipt, customer, settings and login-log actions.

Protected requests require `Authorization: Bearer <jwt>`. Swagger UI is available at `http://127.0.0.1:8000/docs`.
