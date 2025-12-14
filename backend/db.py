import pymysql
from flask import g

# 数据库连接配置
DB_CONFIG = {
    'host': 'localhost',
    'port': 3306,
    'user': 'root',
    'password': 'lz040315',
    'database': 'plant_db',
    'charset': 'utf8mb4'
}

def get_db():
    """获取数据库连接"""
    if 'db' not in g:
        try:
            g.db = pymysql.connect(**DB_CONFIG)
            print("数据库连接成功")
        except Exception as e:
            print(f"数据库连接失败: {e}")
            return None
    return g.db

def close_db(e=None):
    """关闭数据库连接"""
    db = g.pop('db', None)
    if db is not None:
        db.close() 