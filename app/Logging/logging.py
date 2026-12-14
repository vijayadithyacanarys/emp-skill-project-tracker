import logging
import sys
from app.Logging.customformatter.jsonformatter import JsonFormatter
logger = logging.getLogger()

#formatter#
stream_formatter = logging.Formatter(
   fmt = "%(asctime)s - [%(levelname)s] - %(message)s"
)
file_formatter = JsonFormatter()

#handlers#
stream_handler = logging.StreamHandler(sys.stdout)
file_handler = logging.FileHandler('app.logger')

stream_handler.setFormatter(stream_formatter)
file_handler.setFormatter(file_formatter)
 
#adding the handlers to logger object#
logger.handlers = [stream_handler,file_handler]

#set-log level
logger.setLevel(logging.INFO)