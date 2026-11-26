-- Biblioteca: autores, libros, socios y préstamos
CREATE TABLE autores (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  pais TEXT NOT NULL
);

CREATE TABLE libros (
  id INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  autor_id INTEGER NOT NULL REFERENCES autores(id),
  anio INTEGER NOT NULL,
  isbn TEXT UNIQUE NOT NULL
);

CREATE TABLE socios (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  fecha_alta TEXT NOT NULL
);

CREATE TABLE prestamos (
  id INTEGER PRIMARY KEY,
  libro_id INTEGER NOT NULL REFERENCES libros(id),
  socio_id INTEGER NOT NULL REFERENCES socios(id),
  fecha_prestamo TEXT NOT NULL,
  fecha_devolucion TEXT
);

INSERT INTO autores VALUES
  (1, 'Emilia Pardo Bazán', 'España'),
  (2, 'Rosalía de Castro', 'España'),
  (3, 'Julio Cortázar', 'Argentina'),
  (4, 'Ursula K. Le Guin', 'Estados Unidos');

INSERT INTO libros VALUES
  (1, 'Los pazos de Ulloa', 1, 1886, '978-0000000001'),
  (2, 'La madre naturaleza', 1, 1887, '978-0000000002'),
  (3, 'Cantares gallegos', 2, 1863, '978-0000000003'),
  (4, 'Follas novas', 2, 1880, '978-0000000004'),
  (5, 'En las orillas del Sar', 2, 1884, '978-0000000005'),
  (6, 'Rayuela', 3, 1963, '978-0000000006'),
  (7, 'Los desposeídos', 4, 1974, '978-0000000007');

INSERT INTO socios VALUES
  (1, 'Iria Novo', '2022-01-10'),
  (2, 'Xoán Lema', '2023-05-21'),
  (3, 'Noa Barros', '2024-09-03');

INSERT INTO prestamos VALUES
  (1, 1, 1, '2025-01-05', '2025-01-20'),
  (2, 3, 1, '2025-02-01', '2025-02-15'),
  (3, 6, 2, '2025-02-10', NULL),
  (4, 1, 3, '2025-03-01', '2025-03-18'),
  (5, 4, 3, '2025-04-02', NULL),
  (6, 3, 2, '2025-04-20', '2025-05-02');
