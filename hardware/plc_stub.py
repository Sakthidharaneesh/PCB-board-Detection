"""Modbus TCP reject-signal stub for production PLC integration."""


def send_reject_signal(host: str = "localhost", port: int = 502, coil: int = 0) -> bool:
    try:
        from pymodbus.client import ModbusTcpClient
        client = ModbusTcpClient(host, port=port)
        connected = client.connect()
        if connected:
            client.write_coil(coil, True)
            client.close()
        return connected
    except Exception:
        return False
