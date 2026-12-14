import logging
import json
from datetime import datetime
from zoneinfo import ZoneInfo

class JsonFormatter(logging.Formatter):
    def format(self,record):
        log_data = {
            "timestamp":datetime.fromtimestamp(record.created, tz=ZoneInfo("Asia/Kolkata")).strftime("%d-%m-%Y %H:%M:%S"),
            "level":record.levelname,
            "message":record.getMessage(),

            "source":{
                "file":record.filename,
                "function":record.funcName
            }
        }

        if hasattr(record,'log_data'):
            log_data['context'] = record.log_data


        return json.dumps(log_data, default=str)