# Laundry App Backend API

A Node.js/Express backend API for an on-demand laundry and ironing pickup-delivery service.

## Features

- User authentication and management
- Order creation and management
- Delivery partner management
- Laundry partner management
- Area-wise auto assignment logic
- Real-time order tracking
- Payment integration (planned)

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT
- **Validation**: Express Validator
- **Security**: Helmet, CORS

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or cloud instance)
- npm or yarn

### Installation

1. Clone the repository
2. Navigate to the backend directory:
   ```bash
   cd laundry-app-backend
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Create a `.env` file in the root directory and configure your environment variables:
   ```env
   NODE_ENV=development
   PORT=3000
   MONGODB_URI=mongodb://localhost:27017/laundry-app
   JWT_SECRET=your-super-secret-jwt-key
   ```
5. Start MongoDB service
6. Run the development server:
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:3000`

## API Endpoints

### Authentication

#### User Registration
```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "9876543210",
  "password": "password123"
}
```

#### User Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

### Orders

#### Create Order
```http
POST /api/orders
Authorization: Bearer <token>
Content-Type: application/json

{
  "serviceType": "wash_fold",
  "items": [
    {
      "type": "shirt",
      "quantity": 2,
      "description": "Cotton shirts"
    }
  ],
  "weight": 2.5,
  "pickupAddress": {
    "street": "123 Main St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001"
  },
  "deliveryAddress": {
    "street": "123 Main St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001"
  },
  "pickupDateTime": "2024-01-15T10:00:00Z",
  "deliveryDateTime": "2024-01-16T18:00:00Z",
  "paymentMethod": "upi",
  "specialInstructions": "Handle with care"
}
```

#### Get User Orders
```http
GET /api/orders?page=1&limit=10&status=pending
Authorization: Bearer <token>
```

#### Get Order by ID
```http
GET /api/orders/:id
Authorization: Bearer <token>
```

#### Update Order Status (Partners)
```http
PATCH /api/orders/:id/status
Authorization: Bearer <token>
Content-Type: application/json

{
  "status": "picked_up"
}
```

#### Cancel Order
```http
PATCH /api/orders/:id/cancel
Authorization: Bearer <token>
```

### Partners

#### Register Delivery Partner
```http
POST /api/partners/delivery/register
Content-Type: application/json

{
  "name": "Rajesh Kumar",
  "email": "rajesh@example.com",
  "phone": "9876543211",
  "password": "password123",
  "vehicle": {
    "type": "bike",
    "number": "MH12AB1234"
  },
  "serviceArea": {
    "pincode": "400001",
    "city": "Mumbai"
  }
}
```

#### Register Laundry Partner
```http
POST /api/partners/laundry/register
Content-Type: application/json

{
  "businessName": "Clean & Press Laundry",
  "ownerName": "Amit Singh",
  "email": "amit@cleanpress.com",
  "phone": "9876543212",
  "password": "password123",
  "businessAddress": {
    "street": "456 Business Ave",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001"
  },
  "services": ["wash_fold", "ironing"],
  "capacity": {
    "maxOrders": 50
  }
}
```

#### Get Delivery Partner Orders
```http
GET /api/partners/delivery/orders
Authorization: Bearer <token>
```

#### Get Laundry Partner Orders
```http
GET /api/partners/laundry/orders
Authorization: Bearer <token>
```

#### Update Delivery Partner Availability
```http
PATCH /api/partners/delivery/availability
Authorization: Bearer <token>
Content-Type: application/json

{
  "isAvailable": true
}
```

#### Update Laundry Partner Capacity
```http
PATCH /api/partners/laundry/capacity
Authorization: Bearer <token>
Content-Type: application/json

{
  "maxOrders": 60,
  "isAcceptingOrders": true
}
```

## Data Models

### User
- name: String
- email: String (unique)
- phone: String (unique)
- password: String (hashed)
- addresses: Array of address objects
- createdAt: Date

### Order
- user: ObjectId (ref: User)
- serviceType: Enum (wash_fold, ironing, dry_clean, express)
- items: Array of item objects
- weight: Number
- pickupAddress: Address object
- deliveryAddress: Address object
- pickupDateTime: Date
- deliveryDateTime: Date
- status: Enum (pending, confirmed, picked_up, washing, ironing, ready, out_for_delivery, delivered, cancelled)
- deliveryPartner: ObjectId (ref: DeliveryPartner)
- laundryPartner: ObjectId (ref: LaundryPartner)
- pricing: Pricing object
- paymentMethod: Enum (upi, cash, wallet)
- paymentStatus: Enum (pending, paid, failed, refunded)

### DeliveryPartner
- name: String
- email: String (unique)
- phone: String (unique)
- password: String (hashed)
- vehicle: Vehicle object
- serviceArea: Service area object
- rating: Number
- currentOrders: Number
- isActive: Boolean
- isAvailable: Boolean
- isVerified: Boolean

### LaundryPartner
- businessName: String
- ownerName: String
- email: String (unique)
- phone: String (unique)
- password: String (hashed)
- businessAddress: Address object
- services: Array of service types
- capacity: Capacity object
- rating: Number
- isActive: Boolean
- isVerified: Boolean

## Error Handling

The API returns standardized error responses:

```json
{
  "error": "Error message",
  "errors": [
    {
      "msg": "Validation error message",
      "param": "field_name",
      "location": "body"
    }
  ]
}
```

## Security

- JWT-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- CORS protection
- Helmet for security headers
- Rate limiting (planned)

## Development

### Project Structure
```
laundry-app-backend/
├── models/          # Mongoose models
├── routes/          # API routes
├── middleware/      # Custom middleware
├── index.js         # Main application file
├── .env             # Environment variables
├── package.json     # Dependencies and scripts
└── README.md        # This file
```

### Testing the API

You can test the API using tools like Postman or curl. Import the provided collection or use the endpoint examples above.

### Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the ISC License.

## Roadmap

- [ ] OTP-based authentication
- [ ] Real-time notifications with Socket.io
- [ ] Payment gateway integration
- [ ] File upload for order photos
- [ ] Admin dashboard API
- [ ] Analytics and reporting
- [ ] Push notifications
- [ ] Multi-language support
