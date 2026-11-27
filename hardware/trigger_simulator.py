"""Simulate a conveyor trigger by posting a test image every N seconds."""
import argparse
import time
import requests


def run(image_path: str, interval: float, endpoint: str):
    while True:
        with open(image_path, "rb") as image:
            response = requests.post(endpoint, files={"file": image}, timeout=30)
        print(response.status_code, response.json())
        time.sleep(interval)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("image_path")
    parser.add_argument("--interval", type=float, default=5)
    parser.add_argument("--endpoint", default="http://localhost:8000/inspect")
    run(**vars(parser.parse_args()))
