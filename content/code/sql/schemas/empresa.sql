-- Empresa: departamentos, empleados, proyectos y asignaciones
CREATE TABLE departamentos (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  ciudad TEXT NOT NULL
);

CREATE TABLE empleados (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  apellido TEXT NOT NULL,
  salario REAL NOT NULL,
  fecha_alta TEXT NOT NULL,
  dept_id INTEGER REFERENCES departamentos(id),
  jefe_id INTEGER REFERENCES empleados(id)
);

CREATE TABLE proyectos (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  presupuesto REAL NOT NULL,
  dept_id INTEGER NOT NULL REFERENCES departamentos(id)
);

CREATE TABLE asignaciones (
  empleado_id INTEGER NOT NULL REFERENCES empleados(id),
  proyecto_id INTEGER NOT NULL REFERENCES proyectos(id),
  horas INTEGER NOT NULL,
  PRIMARY KEY (empleado_id, proyecto_id)
);

INSERT INTO departamentos VALUES
  (1, 'Ingeniería', 'Ferrol'),
  (2, 'Sistemas', 'Ferrol'),
  (3, 'Calidad', 'Cartagena'),
  (4, 'Compras', 'Madrid');

INSERT INTO empleados VALUES
  (1, 'Lucía', 'Pérez', 52000, '2015-03-01', 1, NULL),
  (2, 'Marcos', 'Rey', 38000, '2018-06-15', 1, 1),
  (3, 'Sara', 'López', 31000, '2021-09-01', 1, 1),
  (4, 'Iván', 'García', 27500, '2023-01-10', 1, 2),
  (5, 'Nerea', 'Castro', 45000, '2016-11-20', 2, NULL),
  (6, 'Pablo', 'Vidal', 29000, '2022-04-04', 2, 5),
  (7, 'Elena', 'Ruiz', 33500, '2019-07-01', 2, 5),
  (8, 'Hugo', 'Martín', 41000, '2017-02-14', 3, NULL),
  (9, 'Alba', 'Souto', 26000, '2024-05-02', 3, 8),
  (10, 'Diego', 'Fraga', 30500, '2020-10-12', NULL, 5);

INSERT INTO proyectos VALUES
  (1, 'Fragata F-110 HMI', 250000, 1),
  (2, 'Migración de servidores', 90000, 2),
  (3, 'Portal de proveedores', 60000, 2),
  (4, 'Auditoría ISO 9001', 30000, 3),
  (5, 'Gemelo digital', 180000, 1);

INSERT INTO asignaciones VALUES
  (1, 1, 120), (2, 1, 300), (3, 1, 250), (4, 1, 200),
  (2, 5, 80), (3, 5, 60),
  (5, 2, 150), (6, 2, 320), (7, 2, 280),
  (8, 4, 100), (9, 4, 180),
  (10, 2, 40);
