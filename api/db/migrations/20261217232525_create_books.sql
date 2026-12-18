-- migrate:up
CREATE TABLE books (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title          text NOT NULL,
  author         text NOT NULL,
  pages          integer NOT NULL CHECK (pages > 0),
  published_date date NOT NULL
);

-- migrate:down
DROP TABLE books;
