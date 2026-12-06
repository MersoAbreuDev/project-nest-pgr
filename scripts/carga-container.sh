#!/bin/sh
set -eu
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
export PGHOST="${PGHOST:-pgr-postgres}"
export PGPORT="${PGPORT:-5432}"
export PGUSER="${PGUSER:-pgr_dev}"
export PGDATABASE="${PGDATABASE:-pgr_teste}"
: "${PGPASSWORD:?defina PGPASSWORD}"

echo "carga: aguardando o banco em $PGHOST:$PGPORT"
tentativas=0
until pg_isready -q; do
  tentativas=$((tentativas + 1))
  [ "$tentativas" -lt 60 ] || { echo "carga: banco indisponivel" >&2; exit 1; }
  sleep 2
done

psql -v ON_ERROR_STOP=1 -q -f "$RAIZ/sql/schema.sql"

existentes="$(psql -At -c 'SELECT count(*) FROM planta')"
if [ "$existentes" = "0" ]; then
  echo "carga: banco vazio, gerando e carregando os dados"
  node "$RAIZ/scripts/gerar-dados.js" "${SEED:-20261130}"
  while IFS=: read -r tabela colunas; do
    [ -n "$tabela" ] || continue
    psql -v ON_ERROR_STOP=1 -q -c "\copy $tabela($colunas) FROM '$RAIZ/sql/dados/$tabela.csv' WITH (FORMAT csv, HEADER true, NULL '')"
  done < "$RAIZ/scripts/tabelas-da-carga.txt"
else
  echo "carga: banco ja populado ($existentes plantas), dados preservados"
fi

psql -v ON_ERROR_STOP=1 -q -f "$RAIZ/sql/indices.sql"
echo "carga: concluida"
