"""Publish inspection events for MES/SCADA subscribers."""
import json


def publish_event(event: dict, broker: str = "localhost", topic: str = "pcb/line1/inspection") -> bool:
    try:
        import paho.mqtt.publish as publish
        publish.single(topic, json.dumps(event), hostname=broker)
        return True
    except Exception:
        return False
