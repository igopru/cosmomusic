#!/bin/sh
# Если docker-compose build не резолвит DNS (Temporary failure in name resolution),
# используйте --network=host для сборки:
#   docker compose build --network=host
#   docker compose up -d
#
# Либо настройте DNS демона Docker в /etc/docker/daemon.json:
#   { "dns": ["8.8.8.8", "1.1.1.1"] }
# После чего перезапустите Docker: systemctl restart docker

docker compose build --network=host && docker compose up -d
