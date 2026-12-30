package com.laaccion.tag;

import com.laaccion.common.PageResponse;
import com.laaccion.common.Pagination;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/tags")
public class TagController {

    private final TagService tagService;

    public TagController(TagService tagService) {
        this.tagService = tagService;
    }

    @GetMapping
    public PageResponse<TagResponse> list(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return tagService.list(Pagination.of(page, size, Sort.by("name")));
    }

    @GetMapping("/trending")
    public List<TagResponse> trending(@RequestParam(defaultValue = "8") int size) {
        return tagService.trending(Pagination.of(0, size, Sort.unsorted()));
    }

    @GetMapping("/{slug}")
    public TagResponse get(@PathVariable String slug) {
        return tagService.get(slug);
    }
}
