package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "document_pages")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DocumentPage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "document_id", nullable = false)
    private DocumentRecord document;

    @Column(name = "page_number", nullable = false)
    private int pageNumber;

    @Column(columnDefinition = "LONGTEXT")
    private String content;

    @Column(name = "section_heading")
    private String sectionHeading;

    @Column(name = "clause_number")
    private String clauseNumber;
}
