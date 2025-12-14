from itemadapter import ItemAdapter
from scrapy.exceptions import DropItem
import pymongo
import logging
import re

class PlantProtectionPipeline:

    def clean_item(self, item):
        """数据清洗"""
        adapter = ItemAdapter(item)

        # 1. 处理缺失值
        for field in adapter.field_names():
            value = adapter.get(field)
            if value is None or value == "":
                if field in ["chinese_name", "protection_level"]:  # 关键字段缺失，删除记录
                    return None
                else:  # 非关键字段缺失，填充空字符串
                    adapter[field] = ""

            # 2. 清理字符串中的空白字符
            if isinstance(value, str):
                adapter[field] = value.strip()

        # 3. 异常值检测与纠正
        if 'elevation_range' in adapter.field_names():
            elevation = adapter.get('elevation_range')
            if elevation:
                # 处理“海拔范围”字段，将“约3000米左右”提取为“3000米”
                match = re.match(r'约?(\d+)\s*米?左右?', elevation)
                if match:
                    adapter['elevation_range'] = f"{match.group(1)}米"

                # 过滤掉“海拔> 10000”的不合理数值
                if '米' in elevation and '>' in elevation:
                    try:
                        value = int(re.sub(r'\D', '', elevation))
                        if value > 10000:
                            adapter['elevation_range'] = "10000米以内"
                    except ValueError:
                        pass

        # 4. 使用正则表达式清除HTML标签和特殊字符
        for field in adapter.field_names():
            value = adapter.get(field)
            if isinstance(value, str):
                # 清除HTML标签
                adapter[field] = re.sub(r'<.*?>', '', value)
                # 清除特殊字符
                adapter[field] = re.sub(r'[^\w\s]', '', value)

        # 5. 处理重复数据（基于chinese_name和latin_name字段）
        if 'chinese_name' in adapter.field_names() and 'latin_name' in adapter.field_names():
            unique_key = f"{adapter['chinese_name']}+{adapter['latin_name']}"
            if unique_key in self.seen_items:
                return None  # 如果该记录已存在，返回None以避免重复
            self.seen_items.add(unique_key)

        return adapter.item

    def validate_item(self, item):
        """数据验证"""
        adapter = ItemAdapter(item)
        if not adapter.get('chinese_name') or not adapter.get('latin_name'):
            return False
        return True


class MongoDBPipeline:
    def __init__(self, host, port, database, collection, user=None, password=None):
        self.host = host
        self.port = port
        self.database = database
        self.collection = collection
        self.user = user
        self.password = password
        self.logger = logging.getLogger(__name__)
        self.client = None
        self.db = None
        self.collection_obj = None
        self.plant_pipeline = PlantProtectionPipeline()

    @classmethod
    def from_crawler(cls, crawler):
        return cls(
            host=crawler.settings.get('MONGODB_HOST', 'localhost'),
            port=crawler.settings.get('MONGODB_PORT', 27017),
            database=crawler.settings.get('MONGODB_DATABASE', 'plant_protection_db'),
            collection=crawler.settings.get('MONGODB_COLLECTION', 'protected_plants2'),
            user=crawler.settings.get('MONGODB_USER'),
            password=crawler.settings.get('MONGODB_PASSWORD')
        )

    def open_spider(self, spider):
        try:
            # 带认证的连接
            if self.user and self.password:
                self.client = pymongo.MongoClient(
                    host=self.host,
                    port=self.port,
                    username=self.user,
                    password=self.password,
                    authSource=self.database,
                    authMechanism='SCRAM-SHA-256'
                )
            else:
                self.client = pymongo.MongoClient(
                    host=self.host,
                    port=self.port
                )

            self.db = self.client[self.database]
            self.collection_obj = self.db[self.collection]
            self.logger.info(f"Connected to MongoDB: {self.host}:{self.port}")

            # 创建索引
            self.create_indexes()

        except Exception as e:
            self.logger.error(f"MongoDB connection failed: {e}")
            raise

    def create_indexes(self):
        """创建复合索引"""
        try:
            self.collection_obj.create_index([
                ("chinese_name", pymongo.TEXT),
                ("latin_name", pymongo.TEXT)
            ])
            self.logger.info("Created search indexes")
        except Exception as e:
            self.logger.error(f"Index creation failed: {e}")

    def close_spider(self, spider):
        if self.client:
            self.client.close()
            self.logger.info("Closed MongoDB connection")

    def process_item(self, item, spider):
        try:
            # 数据清洗和验证（复用原有逻辑）
            cleaned_item = self.plant_pipeline.clean_item(item)
            if not self.plant_pipeline.validate_item(cleaned_item):
                raise DropItem(f"Invalid item dropped: {dict(cleaned_item)}")

            # 转换为字典格式
            item_dict = ItemAdapter(cleaned_item).asdict()

            # 插入数据（使用insert_one）
            result = self.collection_obj.insert_one(item_dict)
            self.logger.debug(f"Inserted document ID: {result.inserted_id}")

            return item
        except pymongo.errors.PyMongoError as e:
            self.logger.error(f"MongoDB operation failed: {e}")
            raise DropItem(f"MongoDB processing failed: {e}")