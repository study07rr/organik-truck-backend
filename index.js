const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();

app.use(cors());
app.use(express.json());

// ===============================
// Shopify Config
// ===============================

const SHOPIFY_STORE_URL = process.env.SHOPIFY_STORE_URL;
const SHOPIFY_ADMIN_ACCESS_TOKEN = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
const SHOPIFY_API_VERSION = process.env.SHOPIFY_API_VERSION;

// ===============================
// Shopify Admin API
// ===============================

const shopifyAdmin = axios.create({
  baseURL: `https://${SHOPIFY_STORE_URL}/admin/api/${SHOPIFY_API_VERSION}`,
  headers: {
    'X-Shopify-Access-Token': SHOPIFY_ADMIN_ACCESS_TOKEN,
    'Content-Type': 'application/json',
  },
});

// ===============================
// Find or Create Customer
// ===============================

app.post('/find-or-create-customer', async (req, res) => {

  const phone = req.body.phone
    ? req.body.phone.trim()
    : '';

  const email = req.body.email
    ? req.body.email.trim().toLowerCase()
    : '';

  if (!phone && !email) {
    return res.status(400).json({
      success: false,
      message: 'Phone or Email required'
    });
  }

  try {

    let customer = null;

    // ===============================
    // Search by Phone
    // ===============================

    if (phone) {

      const phoneSearch = await shopifyAdmin.get(
        '/customers/search.json',
        {
          params: {
            query: `phone:${phone}`
          }
        }
      );

      if (phoneSearch.data.customers.length > 0) {
        customer = phoneSearch.data.customers[0];
      }
    }

    // ===============================
    // Search by Email
    // ===============================

    if (!customer && email) {

      const emailSearch = await shopifyAdmin.get(
        '/customers/search.json',
        {
          params: {
            query: `email:${email}`
          }
        }
      );

      if (emailSearch.data.customers.length > 0) {
        customer = emailSearch.data.customers[0];
      }
    }

    // ===============================
    // Create Customer
    // ===============================

    if (!customer) {

      const customerData = {
        customer: {
          accepts_marketing: false,
          tags: 'mobile-app-user'
        }
      };

      if (phone) {
        customerData.customer.phone = phone;
      }

      if (email) {
        customerData.customer.email = email;
      }

      if (!email && phone) {
        customerData.customer.email =
          `${phone}@app.customer.local`;
      }

      const createResponse = await shopifyAdmin.post(
        '/customers.json',
        customerData
      );

      customer = createResponse.data.customer;
    }

    // ===============================
    // Return Customer
    // ===============================

    res.json({
      success: true,
      id: customer.id.toString(),
      firstName: customer.first_name || '',
      lastName: customer.last_name || '',
      email: customer.email || '',
      phone: customer.phone || '',
      defaultAddress: customer.default_address || null,
      addresses: customer.addresses || []
    });

  } catch (error) {

    console.error(error.response?.data || error.message);

    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.response?.data || error.message
    });
  }
});

// ===============================
// Server
// ===============================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});