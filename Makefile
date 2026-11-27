install:
	pip install -r backend/requirements.txt

dev-backend:
	uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload

dev-frontend:
	npm run dev

up:
	docker compose up --build

down:
	docker compose down

train:
	python ai/train.py --config ai/configs/train.yaml

eval:
	python ai/evaluate.py --mock

drift:
	python scripts/drift_detection.py

test:
	python -m compileall ai backend hardware reports scripts

clean:
	rm -rf data/uploads/* reports/*.pdf reports/*.xlsx
