-- Tienda: clientes, productos, pedidos y líneas de pedido
CREATE TABLE clientes (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  ciudad TEXT NOT NULL,
  email TEXT UNIQUE
);

CREATE TABLE productos (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  categoria TEXT NOT NULL,
  precio REAL NOT NULL,
  stock INTEGER NOT NULL
);

CREATE TABLE pedidos (
  id INTEGER PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  fecha TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'enviado', 'entregado', 'cancelado'))
);

CREATE TABLE lineas_pedido (
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad INTEGER NOT NULL,
  precio_unitario REAL NOT NULL,
  PRIMARY KEY (pedido_id, producto_id)
);

INSERT INTO clientes VALUES
  (1, 'Ana Varela', 'Ferrol', 'ana@example.com'),
  (2, 'Bruno Seoane', 'A Coruña', 'bruno@example.com'),
  (3, 'Carla Méndez', 'Ferrol', 'carla@example.com'),
  (4, 'David Otero', 'Lugo', 'david@example.com'),
  (5, 'Eva Pazos', 'Vigo', NULL),
  (6, 'Fran Iglesias', 'Narón', 'fran@example.com');

INSERT INTO productos VALUES
  (1, 'Teclado mecánico', 'Periféricos', 79.90, 25),
  (2, 'Ratón inalámbrico', 'Periféricos', 24.50, 60),
  (3, 'Monitor 27"', 'Monitores', 289.00, 12),
  (4, 'Monitor 24"', 'Monitores', 159.00, 0),
  (5, 'Portátil 14"', 'Portátiles', 899.00, 7),
  (6, 'Cable HDMI', 'Accesorios', 9.95, 200),
  (7, 'Base de carga', 'Accesorios', 34.00, 15);

INSERT INTO pedidos VALUES
  (1, 1, '2025-01-12', 'entregado'),
  (2, 1, '2025-03-03', 'entregado'),
  (3, 2, '2025-03-20', 'enviado'),
  (4, 3, '2025-05-07', 'pendiente'),
  (5, 1, '2025-06-30', 'pendiente'),
  (6, 4, '2024-11-18', 'entregado'),
  (7, 2, '2025-07-02', 'cancelado'),
  (8, 3, '2025-08-15', 'entregado');

INSERT INTO lineas_pedido VALUES
  (1, 1, 1, 79.90), (1, 2, 2, 24.50),
  (2, 6, 3, 9.95),
  (3, 3, 2, 279.00), (3, 6, 2, 9.95),
  (4, 5, 1, 899.00), (4, 2, 1, 24.50),
  (5, 2, 5, 22.00), (5, 7, 1, 34.00),
  (6, 1, 2, 75.00),
  (7, 4, 1, 159.00),
  (8, 6, 5, 9.95), (8, 2, 3, 24.50);
