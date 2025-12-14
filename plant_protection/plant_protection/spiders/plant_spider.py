import scrapy
from plant_protection.items import PlantProtectionItem

class PlantSpiderSpider(scrapy.Spider):
    name = "plant_spider"
    allowed_domains = ["www.iplant.cn"]
    start_urls = ["https://www.iplant.cn/rep/protlist?page=1"
                  ]

    def parse(self, response):
        rows = response.css('tr')[2:]  # 跳过表头

        for row in rows:
            item = PlantProtectionItem()
            # 提取基础信息
            item['chinese_name'] = row.css('td.td2:nth-child(1) a::text').get(default='').strip()
            item['latin_name'] = row.css('td.td2:nth-child(2) a::text').get(default='').strip()
            item['family'] = row.css('td.td2:nth-child(3)::text').get(default='').strip()
            # 保护级别提取
            protection_cell = row.css('td.td2:nth-child(4), td.td2:nth-child(5)')
            protection_level = protection_cell.xpath('string()').get().strip()
            item['protection_level'] = "Ⅰ级" if "Ⅰ" in protection_level else "Ⅱ级"
            # 详情页链接
            detail_url = row.css('td.td2:nth-child(6) a::attr(href)').get()
            item['detail_url'] = response.urljoin(detail_url) if detail_url else None

            if detail_url:
                yield scrapy.Request(
                    item['detail_url'],
                    callback=self.parse_detail,
                    meta={'item': item, 'page': response.meta.get('page', 1)},
                    priority=10
                )
            else:
                item['page'] = response.meta.get('page', 1)
                yield item

        # 分页处理
        current_page = int(response.url.split('=')[-1]) if '=' in response.url else 1
        next_page = current_page + 1

        if next_page <= 15:
            next_page_url = f"https://www.iplant.cn/rep/protlist?page={next_page}"
            yield scrapy.Request(
                next_page_url,
                callback=self.parse,
                meta={'page': next_page},
                priority=5
            )

    def parse_detail(self, response):
        item = response.meta['item']
        item['page'] = response.meta.get('page', 1)

        # 字段提取函数
        def extract_with_fallback(main_selector, fallback_selector):
            result = response.xpath(main_selector).get()
            if not result or not result.strip():
                result = response.xpath(fallback_selector).get()
            return (result or '').strip().replace('\n', ' ').replace('\r', '')

        item['morphology'] = extract_with_fallback(
            '//div[contains(@class, "centertitle") and contains(text(), "形态特征")]/following-sibling::div[1]//text()',
            '//div[@id="type4"]//text()'
        )
        item['habitat'] = extract_with_fallback(
            '//div[contains(@class, "centertitle") and contains(text(), "生境")]/following-sibling::div[1]//text()',
            '//div[@id="type8"]//text()'
        )
        item['altitude'] = extract_with_fallback(
            '//div[contains(@class, "centertitle") and contains(text(), "海拔")]/following-sibling::div[1]//text()',
            '//div[@id="type1019"]//text()'
        )
        distribution = response.xpath(
            '(//div[contains(@class, "centertitle") and contains(text(), "分布")]/following-sibling::div[1]//text())|((//div[@id="dtlevel"]//text())[2])').get()
        item['distribution'] = (distribution or '').strip() if distribution else ''

        yield item