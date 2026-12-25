const fs = require('fs');
const path = require('path');

// Load products data
const loadProducts = () => {
  try {
    const data = fs.readFileSync(path.join(__dirname, 'data', 'products.json'), 'utf8');
    return JSON.parse(data.trim());
  } catch (error) {
    console.error('Error loading products:', error);
    return [];
  }
};

module.exports = (app) => {
  // API endpoint to get all products with filtering and search
  app.get('/api/products', (req, res) => {
    try {
      let products = loadProducts();
      const { search, category, minPrice, maxPrice, inStock, sortBy, sortOrder } = req.query;

      // Search functionality
      if (search) {
        const searchTerm = search.toLowerCase();
        products = products.filter(product => 
          product.name.toLowerCase().includes(searchTerm) ||
          product.description.toLowerCase().includes(searchTerm) ||
          product.tags.some(tag => tag.toLowerCase().includes(searchTerm))
        );
      }

      // Category filter
      if (category && category !== 'all') {
        products = products.filter(product => product.category === category);
      }

      // Price range filter
      if (minPrice) {
        products = products.filter(product => product.price >= parseInt(minPrice));
      }
      if (maxPrice) {
        products = products.filter(product => product.price <= parseInt(maxPrice));
      }

      // Stock filter
      if (inStock === 'true') {
        products = products.filter(product => product.inStock);
      }

      // Sorting
      if (sortBy) {
        products.sort((a, b) => {
          let aValue = a[sortBy];
          let bValue = b[sortBy];
          
          if (typeof aValue === 'string') {
            aValue = aValue.toLowerCase();
            bValue = bValue.toLowerCase();
          }
          
          if (aValue === bValue) return 0;
          if (sortOrder === 'desc') {
            return bValue > aValue ? 1 : -1;
          }
          return aValue > bValue ? 1 : -1;
        });
      }

      res.json({
        success: true,
        products,
        total: products.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch products'
      });
    }
  });

  app.get('/api/categories', (req, res) => {
    const categories = [...new Set(loadProducts().map(product => product.category))];
    res.json({ success: true, categories });
  });

  app.get('/api/cart', (req, res) => {
    const cart = req.session.cart || [];
    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    res.json({ success: true, cart, total });
  });

  app.post('/api/cart/add', (req, res) => {
    const { productId, quantity = 1 } = req.body || {};
    const product = loadProducts().find(item => item.id === productId);
    if (!product || !product.inStock || quantity !== 1) {
      return res.status(400).json({ success: false, error: 'Invalid product or quantity' });
    }

    const cart = req.session.cart || [];
    const item = cart.find(item => item.id === productId);
    if (item) {
      item.quantity += quantity;
    } else {
      cart.push({ id: product.id, name: product.name, price: product.price, quantity });
    }
    req.session.cart = cart;
    res.json({ success: true });
  });

  app.delete('/api/cart/remove/:id', (req, res) => {
    const cart = req.session.cart || [];
    req.session.cart = cart.filter(item => item.id !== Number(req.params.id));
    res.json({ success: true });
  });

  // Product catalog page route
  app.get('/products', async (req, res) => {
    let user = {
      name: req.session.name == undefined ? null : req.session.name,
      USER_ID: req.session.userId,
    };
    res.render('products', { user });
  });
};
