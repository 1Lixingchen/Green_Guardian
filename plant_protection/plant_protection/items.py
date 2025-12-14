import scrapy

class PlantProtectionItem(scrapy.Item):
    # 基础信息
    chinese_name = scrapy.Field()
    latin_name = scrapy.Field()
    family = scrapy.Field()
    protection_level = scrapy.Field()
    detail_url = scrapy.Field()
    page = scrapy.Field()

    # 详情页信息
    morphology = scrapy.Field() #形态特征
    habitat = scrapy.Field()  #生长环境
    altitude = scrapy.Field()  #海拔
    distribution = scrapy.Field()  #分布