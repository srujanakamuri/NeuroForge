#!/bin/sh
curl -s -X POST http://host.docker.internal:8080/api/devops/webhook -H "Content-Type: application/json" --data-raw '{"status":"SUCCESS","stage":"Build"}'
